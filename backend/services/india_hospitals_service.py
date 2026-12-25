"""
CaseTwin 2.0 - India-Specific Hospital & Government Scheme Intelligence.
Focus: Andhra Pradesh & Telangana (Ayushman Bharat PM-JAY, AP Dr. NTR Vaidya Seva /
Aarogyasri, Telangana Rajiv Aarogyasri).

Honesty & Verification Rules:
- Only lists well-known real hospitals with public official websites/portal links.
- Every record includes `source_name`, `source_url`, `last_updated`, and `verification_note`.
- NEVER fabricates real-time bed availability, doctor duty rosters, or live scheme
  empanelment status — directs clinicians/patients to official portals for final confirmation.
"""

from __future__ import annotations

import json
import math
from typing import Any, Optional

from db import get_conn, parse_json_col

LAST_VERIFIED_DATE = "2026-04-01"

OFFICIAL_SCHEMES = [
    {
        "id": "pmjay",
        "name": "Ayushman Bharat PM-JAY",
        "scope": "National (India)",
        "official_url": "https://hospitals.pmjay.gov.in/",
        "helpline": "14555",
        "description": "National public health assurance scheme. Confirm live hospital empanelment and beneficiary eligibility on the official NHA portal.",
    },
    {
        "id": "ap_aarogyasri",
        "name": "AP Aarogyasri (Dr. NTR Vaidya Seva)",
        "scope": "Andhra Pradesh",
        "official_url": "https://www.ysraarogyasri.ap.gov.in/",
        "helpline": "104",
        "description": "Andhra Pradesh state health insurance trust covering tertiary and specialty procedures at network hospitals.",
    },
    {
        "id": "ts_aarogyasri",
        "name": "Telangana Aarogyasri (Rajiv Aarogyasri)",
        "scope": "Telangana",
        "official_url": "https://www.aarogyasri.telangana.gov.in/",
        "helpline": "104",
        "description": "Telangana state health care trust supporting cashless tertiary care at empanelled government and private hospitals.",
    },
]

_INDIA_HOSPITALS_SEED = [
    {
        "id": "in-ap-aiims-mgl",
        "name": "AIIMS Mangalagiri",
        "hospital_type": "government",
        "state": "Andhra Pradesh",
        "district": "Guntur",
        "city": "Mangalagiri",
        "address": "AIIMS Campus, Mangalagiri, Guntur District, Andhra Pradesh 522503",
        "lat": 16.4375,
        "lng": 80.5685,
        "phone": "08645-296000",
        "website": "https://www.aiimsmangalagiri.edu.in/",
        "specialties": ["Pulmonology", "Internal Medicine", "Radiology", "Cardiology", "Critical Care", "Emergency"],
        "schemes": ["Ayushman Bharat PM-JAY", "AP Aarogyasri"],
        "source_name": "AIIMS Mangalagiri Official Portal",
        "source_url": "https://www.aiimsmangalagiri.edu.in/",
    },
    {
        "id": "in-ap-kgh-vsp",
        "name": "King George Hospital (KGH)",
        "hospital_type": "government",
        "state": "Andhra Pradesh",
        "district": "Visakhapatnam",
        "city": "Visakhapatnam",
        "address": "Maharani Peta, Visakhapatnam, Andhra Pradesh 530002",
        "lat": 17.7107,
        "lng": 83.3059,
        "phone": "0891-2564891",
        "website": "https://visakhapatnam.ap.gov.in/",
        "specialties": ["Pulmonology", "General Medicine", "Cardiology", "Tuberculosis & Chest", "Radiology", "Emergency"],
        "schemes": ["Ayushman Bharat PM-JAY", "AP Aarogyasri"],
        "source_name": "AP Government / PM-JAY Public Directory",
        "source_url": "https://hospitals.pmjay.gov.in/",
    },
    {
        "id": "in-ap-ggh-vja",
        "name": "Government General Hospital (GGH), Vijayawada",
        "hospital_type": "government",
        "state": "Andhra Pradesh",
        "district": "NTR",
        "city": "Vijayawada",
        "address": "NH-16 Service Road, Gunadala, Vijayawada, Andhra Pradesh 520008",
        "lat": 16.5194,
        "lng": 80.6634,
        "phone": "0866-2450550",
        "website": "https://ntr.ap.gov.in/",
        "specialties": ["Pulmonology", "General Medicine", "Radiology", "Cardiology", "Critical Care", "Emergency"],
        "schemes": ["Ayushman Bharat PM-JAY", "AP Aarogyasri"],
        "source_name": "AP Government / PM-JAY Public Directory",
        "source_url": "https://hospitals.pmjay.gov.in/",
    },
    {
        "id": "in-ap-ggh-gnt",
        "name": "Government General Hospital (GGH), Guntur",
        "hospital_type": "government",
        "state": "Andhra Pradesh",
        "district": "Guntur",
        "city": "Guntur",
        "address": "Sambasivapet, Guntur, Andhra Pradesh 522001",
        "lat": 16.3016,
        "lng": 80.4408,
        "phone": "0863-2220035",
        "website": "https://guntur.ap.gov.in/",
        "specialties": ["General Medicine", "Pulmonology", "Radiology", "Cardiology", "Emergency"],
        "schemes": ["Ayushman Bharat PM-JAY", "AP Aarogyasri"],
        "source_name": "AP Government / PM-JAY Public Directory",
        "source_url": "https://hospitals.pmjay.gov.in/",
    },
    {
        "id": "in-ap-svims-tpt",
        "name": "Sri Venkateswara Institute of Medical Sciences (SVIMS)",
        "hospital_type": "government",
        "state": "Andhra Pradesh",
        "district": "Tirupati",
        "city": "Tirupati",
        "address": "Alipiri Road, Tirupati, Andhra Pradesh 517507",
        "lat": 13.6373,
        "lng": 79.4063,
        "phone": "0877-2287777",
        "website": "https://svimstpt.ap.nic.in/",
        "specialties": ["Cardiology", "Pulmonology", "Cardiothoracic Surgery", "Radiology", "Oncology", "Critical Care"],
        "schemes": ["Ayushman Bharat PM-JAY", "AP Aarogyasri"],
        "source_name": "SVIMS Official Portal",
        "source_url": "https://svimstpt.ap.nic.in/",
    },
    {
        "id": "in-ap-manipal-vja",
        "name": "Manipal Hospital, Vijayawada",
        "hospital_type": "private",
        "state": "Andhra Pradesh",
        "district": "Guntur",
        "city": "Tadepalli / Vijayawada",
        "address": "Near Kanaka Durga Varadhi, Tadepalli, Guntur, Andhra Pradesh 522501",
        "lat": 16.4844,
        "lng": 80.6177,
        "phone": "0866-2469700",
        "website": "https://www.manipalhospitals.com/vijayawada/",
        "specialties": ["Pulmonology", "Cardiology", "Critical Care", "Cardiothoracic Surgery", "Radiology", "Oncology"],
        "schemes": ["AP Aarogyasri"],
        "source_name": "Manipal Hospitals Official Website",
        "source_url": "https://www.manipalhospitals.com/vijayawada/",
    },
    {
        "id": "in-ts-nims-hyd",
        "name": "Nizam's Institute of Medical Sciences (NIMS)",
        "hospital_type": "government",
        "state": "Telangana",
        "district": "Hyderabad",
        "city": "Hyderabad",
        "address": "Punjagutta, Hyderabad, Telangana 500082",
        "lat": 17.4220,
        "lng": 78.4521,
        "phone": "040-23489000",
        "website": "https://www.nims.edu.in/",
        "specialties": ["Cardiology", "Pulmonology", "Cardiothoracic Surgery", "Oncology", "Radiology", "Critical Care", "Internal Medicine"],
        "schemes": ["Ayushman Bharat PM-JAY", "Telangana Aarogyasri"],
        "source_name": "NIMS Official Portal",
        "source_url": "https://www.nims.edu.in/",
    },
    {
        "id": "in-ts-gandhi-hyd",
        "name": "Gandhi Hospital",
        "hospital_type": "government",
        "state": "Telangana",
        "district": "Hyderabad",
        "city": "Secunderabad",
        "address": "Musheerabad, Secunderabad, Hyderabad, Telangana 500003",
        "lat": 17.4241,
        "lng": 78.5042,
        "phone": "040-27505566",
        "website": "https://www.gandhihospital.telangana.gov.in/",
        "specialties": ["Pulmonology", "General Medicine", "Emergency", "Critical Care", "Radiology", "Cardiology"],
        "schemes": ["Ayushman Bharat PM-JAY", "Telangana Aarogyasri"],
        "source_name": "Telangana Health / PM-JAY Directory",
        "source_url": "https://hospitals.pmjay.gov.in/",
    },
    {
        "id": "in-ts-ogh-hyd",
        "name": "Osmania General Hospital",
        "hospital_type": "government",
        "state": "Telangana",
        "district": "Hyderabad",
        "city": "Hyderabad",
        "address": "Afzal Gunj, Hyderabad, Telangana 500012",
        "lat": 17.3728,
        "lng": 78.4744,
        "phone": "040-24600121",
        "website": "https://hyderabad.telangana.gov.in/",
        "specialties": ["General Medicine", "Pulmonology", "Emergency", "Cardiology", "Radiology"],
        "schemes": ["Ayushman Bharat PM-JAY", "Telangana Aarogyasri"],
        "source_name": "Telangana Health / PM-JAY Directory",
        "source_url": "https://hospitals.pmjay.gov.in/",
    },
    {
        "id": "in-ts-apollo-jubilee",
        "name": "Apollo Hospitals, Jubilee Hills",
        "hospital_type": "private",
        "state": "Telangana",
        "district": "Hyderabad",
        "city": "Hyderabad",
        "address": "Road No. 72, Film Nagar, Jubilee Hills, Hyderabad, Telangana 500033",
        "lat": 17.4156,
        "lng": 78.4126,
        "phone": "040-23607777",
        "website": "https://www.apollohospitals.com/hyderabad/",
        "specialties": ["Pulmonology", "Cardiology", "Cardiothoracic Surgery", "Oncology", "Critical Care", "Radiology"],
        "schemes": [],
        "source_name": "Apollo Hospitals Official Website",
        "source_url": "https://www.apollohospitals.com/hyderabad/",
    },
    {
        "id": "in-ts-yashoda-somajiguda",
        "name": "Yashoda Hospitals, Somajiguda",
        "hospital_type": "private",
        "state": "Telangana",
        "district": "Hyderabad",
        "city": "Hyderabad",
        "address": "Raj Bhavan Road, Somajiguda, Hyderabad, Telangana 500082",
        "lat": 17.4259,
        "lng": 78.4581,
        "phone": "040-45674567",
        "website": "https://www.yashodahospitals.com/",
        "specialties": ["Pulmonology", "Interventional Pulmonology", "Cardiology", "Critical Care", "Oncology", "Radiology"],
        "schemes": ["Telangana Aarogyasri"],
        "source_name": "Yashoda Hospitals Official Website",
        "source_url": "https://www.yashodahospitals.com/",
    },
    {
        "id": "in-ts-kims-secbad",
        "name": "KIMS Hospitals, Secunderabad",
        "hospital_type": "private",
        "state": "Telangana",
        "district": "Hyderabad",
        "city": "Secunderabad",
        "address": "1-8-31/1, Minister Road, Secunderabad, Telangana 500003",
        "lat": 17.4375,
        "lng": 78.4848,
        "phone": "040-44885000",
        "website": "https://www.kimshospitals.com/secunderabad/",
        "specialties": ["Pulmonology", "Cardiology", "Cardiothoracic Surgery", "Critical Care", "Radiology"],
        "schemes": ["Telangana Aarogyasri"],
        "source_name": "KIMS Hospitals Official Website",
        "source_url": "https://www.kimshospitals.com/secunderabad/",
    },
    {
        "id": "in-ts-care-banjara",
        "name": "CARE Hospitals, Banjara Hills",
        "hospital_type": "private",
        "state": "Telangana",
        "district": "Hyderabad",
        "city": "Hyderabad",
        "address": "Road No. 1, Banjara Hills, Hyderabad, Telangana 500034",
        "lat": 17.4126,
        "lng": 78.4482,
        "phone": "040-61656565",
        "website": "https://www.carehospitals.com/hyderabad/banjara-hills",
        "specialties": ["Cardiology", "Pulmonology", "Critical Care", "Radiology", "Emergency"],
        "schemes": ["Telangana Aarogyasri"],
        "source_name": "CARE Hospitals Official Website",
        "source_url": "https://www.carehospitals.com/hyderabad/banjara-hills",
    },
    {
        "id": "in-ts-mgm-warangal",
        "name": "Mahatma Gandhi Memorial (MGM) Hospital, Warangal",
        "hospital_type": "government",
        "state": "Telangana",
        "district": "Warangal",
        "city": "Warangal",
        "address": "MGM Circle, Warangal, Telangana 506007",
        "lat": 17.9896,
        "lng": 79.5897,
        "phone": "0870-2441818",
        "website": "https://warangal.telangana.gov.in/",
        "specialties": ["General Medicine", "Pulmonology", "Cardiology", "Radiology", "Emergency"],
        "schemes": ["Ayushman Bharat PM-JAY", "Telangana Aarogyasri"],
        "source_name": "Telangana Health / PM-JAY Directory",
        "source_url": "https://hospitals.pmjay.gov.in/",
    },
]


def seed_india_hospitals() -> None:
    conn = get_conn()
    count = conn.execute("SELECT COUNT(*) FROM hospitals").fetchone()[0]
    if count > 0:
        return
    for h in _INDIA_HOSPITALS_SEED:
        conn.execute(
            """
            INSERT OR IGNORE INTO hospitals
            (id, name, hospital_type, state, district, city, address, lat, lng, phone, website,
             specialties_json, schemes_json, emergency_24x7, source_name, source_url, last_updated, verification_note)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)
            """,
            (
                h["id"], h["name"], h["hospital_type"], h["state"], h["district"], h["city"],
                h["address"], h["lat"], h["lng"], h["phone"], h["website"],
                json.dumps(h["specialties"]), json.dumps(h["schemes"]),
                h["source_name"], h["source_url"], LAST_VERIFIED_DATE,
                "Verify live scheme empanelment, procedure coverage, bed availability, and doctor schedules directly with the hospital or official government portal.",
            ),
        )
    conn.commit()


def _haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return round(2 * r * math.asin(math.sqrt(a)), 1)


def query_india_hospitals(
    state: Optional[str] = None,
    hospital_type: Optional[str] = None,
    scheme: Optional[str] = None,
    specialty: Optional[str] = None,
    search: Optional[str] = None,
    user_lat: Optional[float] = None,
    user_lng: Optional[float] = None,
) -> dict[str, Any]:
    seed_india_hospitals()
    conn = get_conn()
    rows = conn.execute("SELECT * FROM hospitals ORDER BY state, name").fetchall()

    results: list[dict[str, Any]] = []
    for r in rows:
        d = dict(r)
        specialties = parse_json_col(d["specialties_json"], [])
        schemes = parse_json_col(d["schemes_json"], [])

        if state and state.lower() != "all" and d["state"].lower() != state.lower():
            continue
        if hospital_type and hospital_type.lower() != "all" and d["hospital_type"].lower() != hospital_type.lower():
            continue
        if scheme and scheme.lower() != "all":
            if not any(scheme.lower() in s.lower() for s in schemes):
                continue
        if specialty and specialty.lower() != "all":
            if not any(specialty.lower() in sp.lower() for sp in specialties):
                continue
        if search:
            q = search.lower()
            blob = f"{d['name']} {d['city']} {d['district']} {d['state']} {' '.join(specialties)} {' '.join(schemes)}".lower()
            if q not in blob:
                continue

        dist_km = None
        if user_lat is not None and user_lng is not None and d["lat"] is not None and d["lng"] is not None:
            dist_km = _haversine_km(user_lat, user_lng, d["lat"], d["lng"])

        results.append({
            "id": d["id"],
            "name": d["name"],
            "hospital_type": d["hospital_type"],
            "state": d["state"],
            "district": d["district"],
            "city": d["city"],
            "address": d["address"],
            "lat": d["lat"],
            "lng": d["lng"],
            "distance_km": dist_km,
            "phone": d["phone"],
            "website": d["website"],
            "specialties": specialties,
            "schemes": schemes,
            "emergency_24x7": bool(d["emergency_24x7"]),
            "source_name": d["source_name"],
            "source_url": d["source_url"],
            "last_updated": d["last_updated"],
            "verification_note": d["verification_note"],
        })

    if user_lat is not None and user_lng is not None:
        results.sort(key=lambda x: x["distance_km"] if x["distance_km"] is not None else 1e9)

    return {
        "hospitals": results,
        "count": len(results),
        "schemes": OFFICIAL_SCHEMES,
        "last_updated": LAST_VERIFIED_DATE,
        "notice": (
            "Directory contains major public and private hospitals with official portal links. "
            "Always confirm current PM-JAY / Aarogyasri empanelment, specialist availability, and "
            "bed availability directly via official government portals or hospital desks."
        ),
    }
