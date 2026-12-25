"""
CaseTwin 2.0 - Medical Research RAG Service.
Retrieves genuine peer-reviewed papers from live public APIs (Europe PMC and OpenAlex),
ranks them by relevance, and produces evidence-grounded explanations while strictly
separating retrieved research evidence from AI-generated explanations.
"""

from __future__ import annotations

import os
import re
from typing import Any

import httpx

EUROPE_PMC_URL = "https://www.ebi.ac.uk/europepmc/webservices/rest/search"
OPENALEX_URL = "https://api.openalex.org/works"


def _tokenize(text: str) -> set[str]:
    return {
        w for w in re.findall(r"[a-zA-Z0-9]{3,}", (text or "").lower())
        if w not in {"the", "and", "for", "with", "that", "this", "from", "are", "was", "were", "have", "has"}
    }


def _reconstruct_openalex_abstract(inv_index: dict[str, list[int]] | None) -> str:
    if not inv_index:
        return ""
    pos_map: dict[int, str] = {}
    for word, positions in inv_index.items():
        for p in positions:
            pos_map[p] = word
    return " ".join(pos_map[k] for k in sorted(pos_map.keys()))


async def _fetch_europe_pmc(query: str, limit: int = 6) -> list[dict[str, Any]]:
    papers: list[dict[str, Any]] = []
    params = {
        "query": query,
        "format": "json",
        "pageSize": limit,
        "resultType": "core",
    }
    async with httpx.AsyncClient(timeout=15.0) as client:
        resp = await client.get(EUROPE_PMC_URL, params=params)
        resp.raise_for_status()
        data = resp.json()
        for item in data.get("resultList", {}).get("result", []):
            pmid = item.get("pmid", "")
            pmcid = item.get("pmcid", "")
            doi = item.get("doi", "")
            if pmcid:
                url = f"https://europepmc.org/article/PMC/{pmcid}"
            elif pmid:
                url = f"https://pubmed.ncbi.nlm.nih.gov/{pmid}/"
            elif doi:
                url = f"https://doi.org/{doi}"
            else:
                url = f"https://europepmc.org/search?query={query}"

            papers.append({
                "id": f"epmc-{item.get('id', pmid or doi)}",
                "title": item.get("title", "Untitled"),
                "authors": item.get("authorString", "Unknown authors"),
                "journal": item.get("journalTitle") or item.get("journalInfo", {}).get("journal", {}).get("title", ""),
                "year": str(item.get("pubYear", "")),
                "abstract": (item.get("abstractText") or "").strip(),
                "doi": doi,
                "pmid": pmid,
                "pmcid": pmcid,
                "citation_count": item.get("citedByCount", 0),
                "source_database": "Europe PMC",
                "url": url,
            })
    return papers


async def _fetch_openalex(query: str, limit: int = 6) -> list[dict[str, Any]]:
    papers: list[dict[str, Any]] = []
    params = {
        "search": query,
        "per-page": limit,
        "filter": "has_abstract:true",
    }
    async with httpx.AsyncClient(timeout=15.0) as client:
        resp = await client.get(
            OPENALEX_URL,
            params=params,
            headers={"User-Agent": "CaseTwin2-ResearchRAG/1.0 (academic-project)"},
        )
        resp.raise_for_status()
        data = resp.json()
        for item in data.get("results", []):
            authors = ", ".join(
                a.get("author", {}).get("display_name", "")
                for a in (item.get("authorships") or [])[:4]
                if a.get("author", {}).get("display_name")
            )
            if len(item.get("authorships") or []) > 4:
                authors += " et al."
            doi_url = item.get("doi") or ""
            doi = doi_url.replace("https://doi.org/", "") if doi_url else ""
            landing = item.get("primary_location", {}).get("landing_page_url") or doi_url or item.get("id", "")
            journal = (item.get("primary_location") or {}).get("source", {}) or {}
            papers.append({
                "id": f"oa-{(item.get('id') or '').split('/')[-1]}",
                "title": item.get("title") or "Untitled",
                "authors": authors or "Unknown authors",
                "journal": journal.get("display_name", ""),
                "year": str(item.get("publication_year", "")),
                "abstract": _reconstruct_openalex_abstract(item.get("abstract_inverted_index")),
                "doi": doi,
                "pmid": "",
                "pmcid": "",
                "citation_count": item.get("cited_by_count", 0),
                "source_database": "OpenAlex",
                "url": landing,
            })
    return papers


async def search_medical_literature(
    query: str,
    context: str = "",
    limit: int = 8,
) -> dict[str, Any]:
    """
    Retrieve real medical research papers from Europe PMC & OpenAlex, deduplicate,
    score relevance, and produce an evidence-grounded synthesis clearly separated
    from verbatim research evidence.
    """
    combined_query = query.strip()
    if not combined_query:
        raise ValueError("Research query cannot be empty.")

    papers: list[dict[str, Any]] = []
    source_errors: list[str] = []

    try:
        epmc = await _fetch_europe_pmc(combined_query, limit=limit)
        papers.extend(epmc)
    except Exception as exc:
        source_errors.append(f"Europe PMC unavailable: {exc}")

    try:
        oa = await _fetch_openalex(combined_query, limit=limit)
        papers.extend(oa)
    except Exception as exc:
        source_errors.append(f"OpenAlex unavailable: {exc}")

    # Deduplicate by normalized title or DOI
    seen_keys: set[str] = set()
    unique_papers: list[dict[str, Any]] = []
    q_tokens = _tokenize(combined_query + " " + context)
    for p in papers:
        norm_title = re.sub(r"\W+", "", p["title"].lower())[:80]
        key = p["doi"].lower() if p["doi"] else norm_title
        if not key or key in seen_keys:
            continue
        seen_keys.add(key)

        p_tokens = _tokenize(p["title"] + " " + p["abstract"])
        overlap = len(q_tokens & p_tokens) / max(len(q_tokens), 1)
        cite_bonus = min(0.15, (p.get("citation_count") or 0) / 1000.0)
        p["relevance_score"] = round(min(1.0, overlap * 0.85 + cite_bonus), 3)
        unique_papers.append(p)

    unique_papers.sort(key=lambda x: x["relevance_score"], reverse=True)
    top_papers = unique_papers[:limit]

    # Build grounded synthesis — strictly separating evidence from AI explanation
    gemini_key = os.getenv("GEMINI_API_KEY", "").strip()
    ai_explanation = ""
    explanation_provider = "extractive_no_llm"

    if top_papers and gemini_key:
        try:
            import google.generativeai as genai
            import asyncio

            genai.configure(api_key=gemini_key)
            model = genai.GenerativeModel("gemini-2.5-flash")
            evidence_block = "\n\n".join(
                f"[{i+1}] {p['title']} ({p['year']}, {p['journal']} | {p['source_database']})\n"
                f"Abstract excerpt: {p['abstract'][:600]}"
                for i, p in enumerate(top_papers[:5])
            )
            prompt = (
                "You are a cautious medical research assistant. Answer the question ONLY using the "
                "numbered research excerpts below. Cite papers inline like [1], [2]. "
                "Do NOT invent statistics, recommendations, or clinical diagnoses. "
                "State uncertainties explicitly.\n\n"
                f"Question: {combined_query}\n"
                f"{f'Clinical Context: {context[:400]}' if context else ''}\n\n"
                f"Retrieved Evidence:\n{evidence_block}\n\n"
                "Provide a concise 4-6 sentence evidence-grounded synthesis:"
            )
            resp = await asyncio.to_thread(model.generate_content, prompt)
            ai_explanation = (resp.text or "").strip()
            explanation_provider = "gemini-2.5-flash"
        except Exception as exc:
            source_errors.append(f"Gemini synthesis skipped: {exc}")

    if not ai_explanation and top_papers:
        snippets = []
        for i, p in enumerate(top_papers[:3]):
            abstract = p.get("abstract") or ""
            first_sent = re.split(r"(?<=[.!?])\s+", abstract)[0] if abstract else "No abstract provided."
            snippets.append(f"[{i+1}] {p['title']} ({p['year'] or 'n.d.'}): {first_sent[:260]}")
        ai_explanation = (
            "Extractive summary from retrieved peer-reviewed sources (no external LLM synthesis key configured):\n\n"
            + "\n".join(snippets)
        )
    elif not top_papers:
        ai_explanation = (
            "No live research papers could be retrieved for this query. "
            "Check network access to Europe PMC / OpenAlex or try broader medical terminology."
        )

    return {
        "query": combined_query,
        "papers": top_papers,
        "total_retrieved": len(top_papers),
        "research_evidence_section": [
            {
                "citation_index": i + 1,
                "title": p["title"],
                "year": p["year"],
                "journal": p["journal"],
                "url": p["url"],
                "doi": p["doi"],
                "pmid": p["pmid"],
                "source_database": p["source_database"],
                "excerpt": (p["abstract"][:320] + "…") if len(p["abstract"]) > 320 else p["abstract"],
            }
            for i, p in enumerate(top_papers[:5])
        ],
        "ai_explanation": {
            "text": ai_explanation,
            "provider": explanation_provider,
            "clearly_labeled": "AI-generated synthesis / extractive summary — verify against primary source articles.",
        },
        "source_errors": source_errors,
        "disclaimer": (
            "Literature retrieval is for clinician and researcher review only. "
            "Do not use retrieved abstracts as standalone diagnostic or treatment instructions."
        ),
    }
