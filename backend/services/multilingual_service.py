"""
CaseTwin 2.0 - Multilingual Patient Assistant Service.
Generates simplified patient-friendly explanations in English (en), Telugu (te),
Hindi (hi), and Tamil (ta) while preserving the original clinical report separately.
"""

from __future__ import annotations

import asyncio
import os
import re
from typing import Any

SUPPORTED_LANGUAGES = {
    "en": {"name": "English", "native": "English", "speech_locale": "en-IN"},
    "te": {"name": "Telugu", "native": "తెలుగు", "speech_locale": "te-IN"},
    "hi": {"name": "Hindi", "native": "हिन्दी", "speech_locale": "hi-IN"},
    "ta": {"name": "Tamil", "native": "தமிழ்", "speech_locale": "ta-IN"},
}

# Verified plain-language medical terminology glossary in EN / TE / HI / TA
MEDICAL_GLOSSARY: dict[str, dict[str, str]] = {
    "consolidation": {
        "term": "Consolidation",
        "en": "An area of the lung that looks denser on an X-ray because air spaces are filled with fluid, mucus, or inflammation (often checked for pneumonia).",
        "te": "ఊపిరితిత్తులలోని గాలి సంచులలో ద్రవం లేదా వాపు చేరడం వల్ల ఎక్స్-రేలో తెల్లగా/దట్టంగా కనిపించే భాగం (తరచుగా న్యుమోనియా కోసం పరిశీలిస్తారు).",
        "hi": "फेफड़े का वह हिस्सा जो एक्स-रे में अधिक घना/सफेद दिखता है क्योंकि हवा की जगह तरल या सूजन भर गई है (अक्सर निमोनिया की जांच के लिए देखा जाता है)।",
        "ta": "காற்று இருக்க வேண்டிய நுரையீரல் பகுதியில் திரவம் அல்லது வீக்கம் நிறைந்து எக்ஸ்-ரேயில் அடர்த்தியாகத் தெரியும் பகுதி (பெரும்பாலும் நிமோனியாவிற்காகப் பார்க்கப்படுகிறது).",
    },
    "pleural effusion": {
        "term": "Pleural effusion",
        "en": "Extra fluid in the thin space between the lung and the chest wall.",
        "te": "ఊపిరితిత్తి మరియు ఛాతీ గోడ మధ్య ఉండే పలుచని భాగంలో అదనపు ద్రవం చేరడం.",
        "hi": "फेफड़े और छाती की दीवार के बीच की पतली जगह में अतिरिक्त तरल जमा होना।",
        "ta": "நுரையீரலுக்கும் மார்புச் சுவருக்கும் இடையிலான மெல்லிய இடைவெளியில் அதிகப்படியான திரவம் சேருதல்.",
    },
    "cardiomegaly": {
        "term": "Cardiomegaly",
        "en": "The heart shadow appears larger than usual on a chest X-ray; a doctor correlates this with view type (AP/PA) and clinical tests.",
        "te": "ఛాతీ ఎక్స్-రేలో గుండె ఆకారం సాధారణం కంటే పెద్దగా కనిపించడం; దీనిని డాక్టర్ ఇతర పరీక్షలతో కలిపి నిర్ధారిస్తారు.",
        "hi": "छाती के एक्स-रे में दिल का आकार सामान्य से बड़ा दिखना; डॉक्टर इसे अन्य जांचों के साथ मिलाकर देखते हैं।",
        "ta": "மார்பு எக்ஸ்-ரேயில் இதயத்தின் நிழல் வழக்கத்தை விடப் பெரிதாகத் தெரிதல்; மருத்துவர் மற்ற பரிசோதனைகளுடன் சேர்த்து இதை மதிப்பிடுவார்.",
    },
    "pneumothorax": {
        "term": "Pneumothorax",
        "en": "Air trapped in the space around the lung, which can press on the lung and needs prompt medical review.",
        "te": "ఊపిరితిత్తి చుట్టూ ఉన్న భాగంలో గాలి చేరడం. ఇది వెంటనే డాక్టర్ పరిశీలన అవసరమయ్యే పరిస్థితి.",
        "hi": "फेफड़े के आसपास की जगह में हवा भर जाना, जिस पर तुरंत डॉक्टर की सलाह आवश्यक होती है।",
        "ta": "நுரையீரலைச் சுற்றியுள்ள இடத்தில் காற்று சேருதல்; இதற்கு உடனடி மருத்துவ மதிப்பீடு தேவை.",
    },
    "edema": {
        "term": "Pulmonary edema",
        "en": "Fluid buildup in the lungs that can make breathing harder.",
        "te": "ఊపిరితిత్తులలో ద్రవం చేరడం, దీనివల్ల శ్వాస తీసుకోవడం కష్టంగా అనిపించవచ్చు.",
        "hi": "फेफड़ों में तरल पदार्थ जमा होना, जिससे सांस लेने में तकलीफ हो सकती है।",
        "ta": "நுரையீரலில் திரவம் சேருதல், இதனால் மூச்சுத் திணறல் ஏற்படலாம்.",
    },
    "atelectasis": {
        "term": "Atelectasis",
        "en": "A small portion of the lung is not fully inflated/expanded on the image.",
        "te": "ఊపిరితిత్తిలోని చిన్న భాగం పూర్తిగా గాలితో వ్యాకోచించకపోవడం.",
        "hi": "फेफड़े का एक छोटा हिस्सा पूरी तरह से हवा से नहीं फैला होना।",
        "ta": "நுரையீரலின் ஒரு சிறிய பகுதி முழுமையாகக் காற்றால் விரிவடையாமல் இருத்தல்.",
    },
    "pneumonia": {
        "term": "Pneumonia",
        "en": "A lung infection that causes inflammation in the air sacs; treatment decisions must come from a clinician.",
        "te": "ఊపిరితిత్తులలోని గాలి సంచులలో వాపును కలిగించే ఇన్ఫెక్షన్. చికిత్స నిర్ణయాలు తప్పనిసరిగా డాక్టర్ ద్వారానే తీసుకోవాలి.",
        "hi": "फेफड़ों की हवा की थैलियों में सूजन पैदा करने वाला संक्रमण। उपचार का निर्णय केवल डॉक्टर से ही लेना चाहिए।",
        "ta": "நுரையீரலில் உள்ள காற்றுப் பைகளில் வீக்கத்தை ஏற்படுத்தும் தொற்று. சிகிச்சை முடிவுகள் மருத்துவரிடமிருந்து மட்டுமே வர வேண்டும்.",
    },
    "hypertension": {
        "term": "Hypertension",
        "en": "High blood pressure over time.",
        "te": "అధిక రక్తపోటు (హై బీపీ).",
        "hi": "उच्च रक्तचाप (हाई बीपी)।",
        "ta": "உயர் இரத்த அழுத்தம்.",
    },
    "dyspnea": {
        "term": "Dyspnea",
        "en": "Shortness of breath or difficulty breathing.",
        "te": "శ్వాస తీసుకోవడంలో ఇబ్బంది లేదా ఆయాసం.",
        "hi": "सांस फूलना या सांस लेने में कठिनाई।",
        "ta": "மூச்சுத் திணறல் அல்லது மூச்சு விடுவதில் சிரமம்.",
    },
}

TEMPLATES = {
    "en": (
        "Patient-Friendly Summary (Not an Official Diagnosis)\n\n"
        "Your clinical report is being reviewed by a doctor. Based on the terms mentioned in the report, "
        "key findings noted include: {terms_list}. Please review the glossary below for simple explanations "
        "and discuss any questions or next steps directly with your treating physician.\n\n"
        "Warning: Seek urgent medical care right away if you experience severe shortness of breath, chest pain, "
        "high fever, or confusion."
    ),
    "te": (
        "రోగికి అర్థమయ్యే సరళమైన సారాంశం (ఇది అధికారిక నిర్ధారణ కాదు)\n\n"
        "మీ వైద్య నివేదికను డాక్టర్ పరిశీలిస్తున్నారు. ఈ నివేదికలో పేర్కొన్న ముఖ్యమైన అంశాలు: {terms_list}. "
        "వీటి సాధారణ అర్థాల కోసం క్రింది పదకోశాన్ని చూడండి. మీ సందేహాలు మరియు తదుపరి చికిత్స గురించి "
        "నేరుగా మీ డాక్టర్‌తో మాట్లాడండి.\n\n"
        "ముఖ్య గమనిక: తీవ్రమైన ఆయాసం, ఛాతీ నొప్పి, అధిక జ్వరం లేదా తలతిరగడం వంటి లక్షణాలు ఉంటే వెంటనే ఆసుపత్రిని సంప్రదించండి."
    ),
    "hi": (
        "रोगी के लिए सरल सारांश (यह आधिकारिक निदान नहीं है)\n\n"
        "आपकी क्लिनिकल रिपोर्ट की समीक्षा डॉक्टर द्वारा की जा रही है। रिपोर्ट में उल्लिखित मुख्य शब्द हैं: {terms_list}। "
        "इनके आसान अर्थ नीचे दी गई शब्दावली में पढ़ें। किसी भी प्रश्न या अगले कदम के लिए कृपया अपने डॉक्टर से सीधे परामर्श लें।\n\n"
        "चेतावनी: यदि सांस लेने में गंभीर तकलीफ, सीने में दर्द, तेज बुखार या चक्कर आएं, तो तुरंत आपातकालीन चिकित्सा सहायता लें।"
    ),
    "ta": (
        "நோயாளிக்கு எளிதாகப் புரியும் சுருக்கம் (இது அதிகாரப்பூர்வ மருத்துவக் கண்டறிதல் அல்ல)\n\n"
        "உங்கள் மருத்துவ அறிக்கையை மருத்துவர் ஆய்வு செய்து வருகிறார். அறிக்கையில் குறிப்பிடப்பட்டுள்ள முக்கியச் சொற்கள்: {terms_list}. "
        "இவற்றின் எளிய விளக்கங்களைக் கீழே பார்க்கவும். உங்கள் கேள்விகள் மற்றும் அடுத்த கட்ட சிகிச்சை குறித்து நேரடியாக மருத்துவருடன் ஆலோசிக்கவும்.\n\n"
        "எச்சரிக்கை: கடுமையான மூச்சுத் திணறல், நெஞ்சு வலி, அதிக காய்ச்சல் அல்லது மயக்கம் இருந்தால் உடனடியாக அவசர மருத்துவ உதவி பெறுங்கள்."
    ),
}


def extract_glossary_terms(text: str, lang: str) -> list[dict[str, str]]:
    lower = (text or "").lower()
    matched: list[dict[str, str]] = []
    for key, entry in MEDICAL_GLOSSARY.items():
        if key in lower:
            matched.append({
                "term": entry["term"],
                "explanation": entry.get(lang, entry["en"]),
                "english_explanation": entry["en"],
            })
    return matched


async def generate_patient_summary(clinical_text: str, language: str = "en") -> dict[str, Any]:
    lang = language.lower().strip()
    if lang not in SUPPORTED_LANGUAGES:
        lang = "en"
    lang_info = SUPPORTED_LANGUAGES[lang]

    glossary = extract_glossary_terms(clinical_text, lang)
    terms_list = ", ".join(g["term"] for g in glossary) if glossary else (
        {"en": "clinical observations requiring physician review",
         "te": "డాక్టర్ పరిశీలన అవసరమయ్యే వైద్య అంశాలు",
         "hi": "डॉक्टर की समीक्षा के लिए आवश्यक क्लिनिकल टिप्पणियां",
         "ta": "மருத்துவர் ஆய்வு செய்ய வேண்டிய மருத்துவக் குறிப்புகள்"}[lang]
    )

    gemini_key = os.getenv("GEMINI_API_KEY", "").strip()
    simplified = ""
    provider = "structured_glossary_template"

    if gemini_key and clinical_text.strip():
        try:
            import google.generativeai as genai
            genai.configure(api_key=gemini_key)
            model = genai.GenerativeModel("gemini-2.5-flash")
            prompt = (
                f"Translate and simplify the following medical report excerpt for a patient in "
                f"{lang_info['name']} ({lang_info['native']}).\n"
                "Rules:\n"
                "- Use simple, calm, empathetic language (6th-grade reading level).\n"
                "- Do NOT state a definitive diagnosis or prescribe/change treatments.\n"
                "- Explicitly state that a qualified doctor must review the official clinical report.\n"
                "- Keep it concise (4-6 sentences).\n\n"
                f"Original Clinical Report (preserve separately):\n{clinical_text[:1800]}\n"
            )
            resp = await asyncio.to_thread(model.generate_content, prompt)
            if resp.text and resp.text.strip():
                simplified = resp.text.strip()
                provider = "gemini-2.5-flash"
        except Exception as exc:
            print(f"[Multilingual] Gemini translation failed, using template: {exc}")

    if not simplified:
        simplified = TEMPLATES[lang].format(terms_list=terms_list)

    return {
        "language": lang,
        "language_name": lang_info["name"],
        "native_name": lang_info["native"],
        "speech_locale": lang_info["speech_locale"],
        "original_clinical_report": clinical_text,
        "simplified_explanation": simplified,
        "glossary": glossary,
        "provider": provider,
        "separation_notice": (
            "This simplified translation is clearly separated from the official clinical documentation above "
            "and is intended solely to help patients prepare questions for their doctor."
        ),
    }
