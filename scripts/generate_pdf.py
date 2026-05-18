"""
MediMind Lite — Medical Knowledge Base PDF Generator
Generates: docs/medi_mind_knowledge_base.pdf
"""

import os
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch
from reportlab.lib import colors
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, PageBreak,
    Table, TableStyle, HRFlowable
)
from reportlab.lib.enums import TA_CENTER, TA_LEFT

# ── Output path ───────────────────────────────────────────────────────────────
OUTPUT = os.path.join(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
    "docs", "medi_mind_knowledge_base.pdf"
)
os.makedirs(os.path.dirname(OUTPUT), exist_ok=True)

# ── Colour palette ────────────────────────────────────────────────────────────
NAVY   = colors.HexColor("#0A1628")
BLUE   = colors.HexColor("#1E3A5F")
TEAL   = colors.HexColor("#0D9488")
LGRAY  = colors.HexColor("#F0F4F8")
DGRAY  = colors.HexColor("#4A5568")
WHITE  = colors.white

# ── Page template (header + footer) ──────────────────────────────────────────
def on_page(canvas, doc):
    w, h = letter
    # Header bar
    canvas.setFillColor(NAVY)
    canvas.rect(0, h - 36, w, 36, fill=1, stroke=0)
    canvas.setFillColor(WHITE)
    canvas.setFont("Helvetica-Bold", 10)
    canvas.drawString(40, h - 24, "MediMind Lite")
    canvas.setFont("Helvetica", 9)
    canvas.drawRightString(w - 40, h - 24, "Medical Knowledge Base")

    # Footer
    canvas.setFillColor(DGRAY)
    canvas.setFont("Helvetica", 8)
    canvas.drawCentredString(w / 2, 20, f"Page {doc.page}  |  For informational purposes only — not a substitute for professional medical advice.")

# ── Styles ────────────────────────────────────────────────────────────────────
base = getSampleStyleSheet()

def style(name, parent="Normal", **kw):
    return ParagraphStyle(name, parent=base[parent], **kw)

S = {
    "h1":    style("h1",    "Heading1", fontSize=18, textColor=NAVY,  spaceAfter=6,  spaceBefore=14),
    "h2":    style("h2",    "Heading2", fontSize=13, textColor=BLUE,  spaceAfter=4,  spaceBefore=10),
    "body":  style("body",  "Normal",   fontSize=10, textColor=DGRAY, spaceAfter=4,  leading=15),
    "bull":  style("bull",  "Normal",   fontSize=10, textColor=DGRAY, spaceAfter=2,  leading=14, leftIndent=14, bulletIndent=4),
    "toc":   style("toc",   "Normal",   fontSize=11, textColor=BLUE,  spaceAfter=5,  leading=16),
    "small": style("small", "Normal",   fontSize=8,  textColor=DGRAY, spaceAfter=2),
    "qa_q":  style("qa_q",  "Normal",   fontSize=10, textColor=NAVY,  spaceAfter=2,  leading=14, fontName="Helvetica-Bold"),
    "qa_a":  style("qa_a",  "Normal",   fontSize=10, textColor=DGRAY, spaceAfter=6,  leading=14, leftIndent=10),
}

def H(text, level=1):  return Paragraph(text, S[f"h{level}"])
def P(text):            return Paragraph(text, S["body"])
def B(text):            return Paragraph(f"&#8226;  {text}", S["bull"])
def Gap(n=8):           return Spacer(1, n)
def Rule():             return HRFlowable(width="100%", thickness=0.5, color=colors.HexColor("#CBD5E0"), spaceAfter=6, spaceBefore=6)

# ── Story ─────────────────────────────────────────────────────────────────────
story = []

# ══════════════════════════════════════════════════════════════════════════════
# PAGE 1 — TITLE
# ══════════════════════════════════════════════════════════════════════════════
story += [
    Spacer(1, 1.2 * inch),
    Paragraph("MediMind Lite", ParagraphStyle("T1", parent=base["Title"], fontSize=32, textColor=NAVY, alignment=TA_CENTER)),
    Spacer(1, 10),
    Paragraph("Medical Knowledge Base", ParagraphStyle("T2", parent=base["Normal"], fontSize=18, textColor=TEAL, alignment=TA_CENTER)),
    Spacer(1, 6),
    Paragraph("Comprehensive Patient Education &amp; Clinical Reference Guide", ParagraphStyle("T3", parent=base["Normal"], fontSize=11, textColor=DGRAY, alignment=TA_CENTER)),
    Spacer(1, 0.4 * inch),
    HRFlowable(width="60%", thickness=1.5, color=TEAL, hAlign="CENTER", spaceAfter=20, spaceBefore=20),
    Spacer(1, 0.3 * inch),
    Paragraph("Version 1.0  |  2025", ParagraphStyle("T4", parent=base["Normal"], fontSize=10, textColor=DGRAY, alignment=TA_CENTER)),
    Spacer(1, 1.6 * inch),
    Paragraph(
        "<i>This AI assistant is for informational purposes only and is not a substitute for "
        "professional medical advice. Always consult a qualified healthcare professional for "
        "diagnosis and treatment.</i>",
        ParagraphStyle("disc", parent=base["Normal"], fontSize=8, textColor=DGRAY, alignment=TA_CENTER, leading=12)
    ),
    PageBreak(),
]

# ══════════════════════════════════════════════════════════════════════════════
# PAGE 2 — TABLE OF CONTENTS
# ══════════════════════════════════════════════════════════════════════════════
story += [H("Table of Contents"), Rule(), Gap()]
toc_data = [
    ("1.", "Common Symptoms",          "3"),
    ("2.", "Common Diseases",          "3"),
    ("3.", "Basic Medicine Information","5"),
    ("4.", "Frequently Asked Questions","6"),
    ("5.", "Patient Guidance",         "7"),
]
for num, title, pg in toc_data:
    row = Table(
        [[Paragraph(f"<b>{num}</b>  {title}", S["toc"]), Paragraph(pg, ParagraphStyle("pgn", parent=base["Normal"], fontSize=11, alignment=1))]],
        colWidths=[5.5 * inch, 0.5 * inch]
    )
    row.setStyle(TableStyle([("VALIGN", (0,0), (-1,-1), "MIDDLE"), ("BOTTOMPADDING", (0,0), (-1,-1), 6)]))
    story.append(row)
    story.append(HRFlowable(width="100%", thickness=0.3, color=colors.HexColor("#E2E8F0"), spaceAfter=2))

story.append(PageBreak())

# ══════════════════════════════════════════════════════════════════════════════
# PAGE 3 — COMMON SYMPTOMS
# ══════════════════════════════════════════════════════════════════════════════
story += [H("1. Common Symptoms"), Rule()]
story += [
    P("Symptoms are signals your body sends to indicate something may be wrong. Recognising them early helps with timely treatment."),
    Gap(),
    H("General Symptoms", 2),
]
general_syms = [
    ("Fever", "Body temperature above 38°C (100.4°F). Often signals infection."),
    ("Fatigue", "Persistent tiredness not relieved by rest. May indicate anaemia, infection, or chronic disease."),
    ("Headache", "Pain in the head or neck area. Can be tension-type, migraine, or secondary to illness."),
    ("Nausea / Vomiting", "Feeling of sickness with or without vomiting. Common in GI conditions, infections, or medication side-effects."),
    ("Shortness of Breath", "Difficulty breathing at rest or on exertion. Warrants prompt medical evaluation."),
    ("Chest Pain", "Pressure, tightness, or sharp pain in the chest. Seek emergency care immediately."),
    ("Cough", "Dry or productive cough lasting more than 3 weeks needs investigation."),
    ("Joint / Muscle Pain", "Aching or stiffness in joints or muscles — common in flu, arthritis, or overuse."),
]
tbl = Table(
    [["Symptom", "Description"]] + [[s, d] for s, d in general_syms],
    colWidths=[1.6 * inch, 4.4 * inch]
)
tbl.setStyle(TableStyle([
    ("BACKGROUND",    (0, 0), (-1, 0), BLUE),
    ("TEXTCOLOR",     (0, 0), (-1, 0), WHITE),
    ("FONTNAME",      (0, 0), (-1, 0), "Helvetica-Bold"),
    ("FONTSIZE",      (0, 0), (-1, -1), 9),
    ("ROWBACKGROUNDS",(0, 1), (-1, -1), [WHITE, LGRAY]),
    ("GRID",          (0, 0), (-1, -1), 0.3, colors.HexColor("#CBD5E0")),
    ("VALIGN",        (0, 0), (-1, -1), "TOP"),
    ("TOPPADDING",    (0, 0), (-1, -1), 5),
    ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
    ("LEFTPADDING",   (0, 0), (-1, -1), 6),
]))
story += [tbl, Gap(12)]

# ══════════════════════════════════════════════════════════════════════════════
# PAGE 3-4 — COMMON DISEASES
# ══════════════════════════════════════════════════════════════════════════════
story += [H("2. Common Diseases"), Rule()]

diseases = [
    {
        "name": "Diabetes (Type 2)",
        "def":  "A chronic condition where the body does not produce or use insulin effectively, leading to high blood sugar.",
        "symptoms": ["Frequent urination", "Excessive thirst", "Unexplained weight loss", "Blurred vision", "Slow-healing wounds"],
        "treatment": ["Lifestyle changes (diet + exercise)", "Oral medications (Metformin)", "Insulin therapy if needed", "Regular blood sugar monitoring"],
    },
    {
        "name": "Hypertension (High Blood Pressure)",
        "def":  "Persistent blood pressure ≥ 130/80 mmHg. A major risk factor for stroke and heart disease.",
        "symptoms": ["Often asymptomatic", "Headaches (severe)", "Dizziness", "Shortness of breath"],
        "treatment": ["Low-sodium diet", "Regular exercise", "ACE inhibitors, beta-blockers, or diuretics", "Stress reduction"],
    },
    {
        "name": "Asthma",
        "def":  "A chronic inflammatory lung disease causing airway narrowing, leading to breathing difficulty.",
        "symptoms": ["Wheezing", "Shortness of breath", "Chest tightness", "Coughing (especially at night)"],
        "treatment": ["Reliever inhalers (Salbutamol)", "Controller inhalers (corticosteroids)", "Avoid triggers (dust, smoke, allergens)"],
    },
    {
        "name": "Common Cold & Influenza",
        "def":  "Viral respiratory infections. Flu is more severe and sudden in onset than a cold.",
        "symptoms": ["Runny / stuffy nose", "Sore throat", "Body aches (flu)", "Fever (flu)", "Fatigue"],
        "treatment": ["Rest and hydration", "Paracetamol for fever/pain", "Antivirals for flu (if early)", "No antibiotics (viral cause)"],
    },
    {
        "name": "Gastritis / GERD",
        "def":  "Gastritis is stomach lining inflammation; GERD is acid reflux into the oesophagus.",
        "symptoms": ["Burning stomach pain", "Heartburn", "Nausea", "Bloating", "Regurgitation"],
        "treatment": ["Antacids or Omeprazole (PPIs)", "Avoid spicy/fatty foods", "Small frequent meals", "Elevate head during sleep"],
    },
]

for d in diseases:
    story += [H(d["name"], 2), P(d["def"]), Gap(4)]
    cols = [
        ["<b>Symptoms</b>"] + [f"• {s}" for s in d["symptoms"]],
        ["<b>Treatment</b>"] + [f"• {t}" for t in d["treatment"]],
    ]
    max_r = max(len(cols[0]), len(cols[1]))
    for c in cols:
        while len(c) < max_r:
            c.append("")
    rows = [[Paragraph(cols[0][i], S["bull"] if i>0 else S["qa_q"]),
             Paragraph(cols[1][i], S["bull"] if i>0 else S["qa_q"])]
            for i in range(max_r)]
    t = Table(rows, colWidths=[3 * inch, 3 * inch])
    t.setStyle(TableStyle([
        ("BACKGROUND",    (0, 0), (-1, 0), LGRAY),
        ("FONTNAME",      (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE",      (0, 0), (-1, -1), 9),
        ("GRID",          (0, 0), (-1, -1), 0.3, colors.HexColor("#CBD5E0")),
        ("VALIGN",        (0, 0), (-1, -1), "TOP"),
        ("TOPPADDING",    (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ("LEFTPADDING",   (0, 0), (-1, -1), 6),
    ]))
    story += [t, Gap(10)]

story.append(PageBreak())

# ══════════════════════════════════════════════════════════════════════════════
# PAGE 5 — MEDICINE INFORMATION
# ══════════════════════════════════════════════════════════════════════════════
story += [H("3. Basic Medicine Information"), Rule(),
          P("Always take medicines as prescribed. Never self-medicate without professional guidance."), Gap(8)]

meds = [
    ("Paracetamol (Acetaminophen)", "Fever, mild-to-moderate pain",    "Adults: 500–1000 mg every 4–6 hrs (max 4 g/day)", "Liver damage in overdose; avoid alcohol"),
    ("Ibuprofen",                   "Pain, inflammation, fever",        "Adults: 200–400 mg every 6–8 hrs with food",       "GI irritation; avoid in kidney disease"),
    ("Metformin",                   "Type 2 diabetes",                  "500 mg twice daily, titrated up to 2000 mg/day",   "GI upset; hold before contrast scans"),
    ("Amoxicillin",                 "Bacterial infections",             "250–500 mg every 8 hrs for 5–7 days",              "Allergy risk; complete the full course"),
    ("Omeprazole",                  "Acid reflux, gastric ulcers",      "20 mg once daily before breakfast",                "Long-term use may affect B12 absorption"),
    ("Salbutamol Inhaler",          "Asthma, bronchospasm relief",      "1–2 puffs (100 mcg/puff) as needed",              "Tremor, palpitations with overuse"),
    ("Cetirizine",                  "Allergies, hay fever, urticaria",  "10 mg once daily",                                 "Drowsiness; avoid driving if affected"),
]
med_header = ["Medicine", "Used For", "Typical Dose", "Key Warning"]
med_rows   = [med_header] + [list(m) for m in meds]
med_tbl = Table(med_rows, colWidths=[1.4*inch, 1.4*inch, 2.0*inch, 1.2*inch])
med_tbl.setStyle(TableStyle([
    ("BACKGROUND",    (0, 0), (-1, 0), NAVY),
    ("TEXTCOLOR",     (0, 0), (-1, 0), WHITE),
    ("FONTNAME",      (0, 0), (-1, 0), "Helvetica-Bold"),
    ("FONTSIZE",      (0, 0), (-1, -1), 8),
    ("ROWBACKGROUNDS",(0, 1), (-1, -1), [WHITE, LGRAY]),
    ("GRID",          (0, 0), (-1, -1), 0.3, colors.HexColor("#CBD5E0")),
    ("VALIGN",        (0, 0), (-1, -1), "TOP"),
    ("TOPPADDING",    (0, 0), (-1, -1), 5),
    ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
    ("LEFTPADDING",   (0, 0), (-1, -1), 4),
    ("WORDWRAP",      (0, 0), (-1, -1), True),
]))
story += [med_tbl, PageBreak()]

# ══════════════════════════════════════════════════════════════════════════════
# PAGE 6 — FAQs
# ══════════════════════════════════════════════════════════════════════════════
story += [H("4. Frequently Asked Questions"), Rule()]

faqs = [
    ("What is a normal blood pressure?",
     "120/80 mmHg is considered normal. 130/80 mmHg or above is high. Below 90/60 mmHg may indicate low blood pressure."),
    ("What is a normal blood sugar level?",
     "Fasting: 70–99 mg/dL (normal). 100–125 mg/dL = pre-diabetes. 126 mg/dL or above = diabetes."),
    ("When should I go to the emergency room?",
     "Seek emergency care for: chest pain, difficulty breathing, sudden severe headache, signs of stroke (face drooping, arm weakness, speech difficulty), or high fever with stiff neck."),
    ("Can diabetes be cured?",
     "Type 1 cannot be cured. Type 2 can be put into remission with significant weight loss and lifestyle changes, but lifelong management is usually required."),
    ("What is the difference between a cold and flu?",
     "Flu appears suddenly with fever, body aches, and fatigue. A cold develops gradually with runny nose and mild symptoms. Flu is generally more severe."),
    ("How much water should I drink daily?",
     "Adults should aim for 8–10 glasses (2–2.5 litres) per day. Needs increase with exercise, heat, or illness."),
    ("What are common antibiotic side effects?",
     "Nausea, diarrhoea, stomach upset, and allergic reactions. Always complete the prescribed course even if you feel better."),
    ("Is it safe to take ibuprofen every day?",
     "No. Long-term daily use can cause gastric ulcers, kidney problems, and increased cardiovascular risk. Use only as needed."),
    ("What does high cholesterol mean?",
     "LDL (bad) cholesterol above 130 mg/dL increases heart disease risk. HDL (good) cholesterol above 60 mg/dL is protective. Diet and exercise help manage levels."),
    ("What are signs of dehydration?",
     "Dark urine, dry mouth, dizziness, fatigue, and reduced urination. Severe dehydration requires medical attention."),
]

for q, a in faqs:
    story += [Paragraph(f"Q: {q}", S["qa_q"]), Paragraph(f"A: {a}", S["qa_a"]), Gap(4)]

story.append(PageBreak())

# ══════════════════════════════════════════════════════════════════════════════
# PAGE 7 — PATIENT GUIDANCE
# ══════════════════════════════════════════════════════════════════════════════
story += [H("5. Simple Patient Guidance"), Rule()]

guidance = [
    ("Healthy Diet", [
        "Eat a balanced diet: vegetables, fruits, whole grains, lean protein.",
        "Limit salt (under 5 g/day), sugar, and saturated fats.",
        "Avoid processed and ultra-processed foods.",
        "Include healthy fats: olive oil, nuts, avocado.",
    ]),
    ("Physical Activity", [
        "Aim for at least 150 minutes of moderate exercise per week.",
        "Walking, cycling, or swimming are excellent options.",
        "Strength training 2x per week maintains muscle mass.",
        "Avoid prolonged sitting — take breaks every 30–60 minutes.",
    ]),
    ("Sleep", [
        "Adults need 7–9 hours of quality sleep per night.",
        "Keep a consistent sleep/wake schedule.",
        "Avoid screens 30–60 minutes before bedtime.",
        "A cool, dark, quiet room improves sleep quality.",
    ]),
    ("Preventive Care", [
        "Schedule annual check-ups with your doctor.",
        "Monitor blood pressure, blood sugar, and cholesterol regularly.",
        "Stay up to date with vaccinations (flu, tetanus, COVID-19).",
        "Cancer screenings: mammogram, colonoscopy, Pap smear as advised.",
    ]),
    ("Mental Health", [
        "Practice deep breathing or mindfulness for 10 minutes daily.",
        "Maintain social connections — isolation worsens health.",
        "Seek professional help if you experience persistent low mood or anxiety.",
        "Limit alcohol and avoid tobacco and recreational drugs.",
    ]),
    ("Emergency Warning Signs — Act Immediately", [
        "Chest pain or pressure — possible heart attack.",
        "Sudden face drooping, arm weakness, or slurred speech — possible stroke.",
        "Difficulty breathing or blue lips — seek emergency care.",
        "Severe allergic reaction (swollen throat, rash, low BP) — anaphylaxis.",
        "Blood sugar below 70 mg/dL with confusion — diabetic emergency.",
    ]),
]

for title, bullets in guidance:
    story += [H(title, 2)]
    for b in bullets:
        story.append(B(b))
    story.append(Gap(8))

# ── Final disclaimer ──────────────────────────────────────────────────────────
story += [
    Rule(),
    Paragraph(
        "<b>Medical Disclaimer:</b> The information in this document is provided for general "
        "educational purposes only. It does not replace professional medical advice, diagnosis, "
        "or treatment. If you have a medical concern, always consult a qualified healthcare provider.",
        S["small"]
    ),
]

# ══════════════════════════════════════════════════════════════════════════════
# BUILD
# ══════════════════════════════════════════════════════════════════════════════
doc = SimpleDocTemplate(
    OUTPUT,
    pagesize=letter,
    topMargin=0.7 * inch,
    bottomMargin=0.5 * inch,
    leftMargin=0.9 * inch,
    rightMargin=0.9 * inch,
)
doc.build(story, onFirstPage=on_page, onLaterPages=on_page)
print(f"PDF saved: {OUTPUT}")
