"""Google Gemini API service with Google Search grounding for Gujarati birthday blessings."""

from __future__ import annotations

import logging
from google import genai
from google.genai import types

from app.config import get_settings

logger = logging.getLogger(__name__)


def generate_gujarati_birthday_wish(
    name_english: str,
    name_gujarati: str,
    role_gujarati: str = "સુપ્રસિદ્ધ કલાકાર",
) -> dict[str, str]:
    """Research celebrity works via Google Search grounding and return a respectful 2-3 line Gujarati blessing."""
    settings = get_settings()
    client = genai.Client(api_key=settings.gemini_api_key)

    ending_phrase = f"જન્મદિવસની ખૂબ ખૂબ શુભેચ્છાઓ {name_gujarati}!"

    prompt = (
        f"You are writing a warm, respectful Gujarati Instagram story birthday blessing on behalf of "
        f"'ડબગરવાડ ચા રાજા' (Dabgarwad Cha Raja, Ahmedabad Ganpati Mandal).\n\n"
        f"Celebrity / Guest details:\n"
        f"- English Name (for Google Search lookup): {name_english}\n"
        f"- Gujarati Name: {name_gujarati}\n"
        f"- Role/Field: {role_gujarati}\n\n"
        f"Instructions:\n"
        f"1. Use Google Search to find 1 real, famous song, movie, TV show, or notable work of {name_english}.\n"
        f"2. Write strictly 2 to 3 respectful, natural lines in pure Gujarati script.\n"
        f"3. Gently mention that 1 famous work (movie/song/show/contribution) with appreciation.\n"
        f"4. Pray to ગણપતિ બાપ્પા (Bappa) for their health, happiness, and continued success.\n"
        f"5. End strictly with: {ending_phrase} followed by exactly 1 fitting emoji (e.g., 🙏 or 🎂 or 🌺).\n"
        f"6. Do NOT include any hashtags, markdown, quotes, English explanations, or extra headings. Return ONLY the Gujarati blessing text."
    )

    try:
        response = client.models.generate_content(
            model="gemini-2.5-flash",
            contents=prompt,
            config=types.GenerateContentConfig(
                tools=[types.Tool(google_search=types.GoogleSearch())],
                temperature=0.7,
                max_output_tokens=300,
            ),
        )
        text = (response.text or "").strip()
        if not text:
            raise ValueError("Empty response from Gemini")
        return {"wish_text": text, "source": "gemini_grounded"}
    except Exception as exc:
        logger.warning("Gemini grounded wish generation failed for %s: %s", name_english, exc)
        # Graceful respectful fallback if grounding or quota temporarily fails
        fallback = (
            f"આપની અદ્ભુત કલા અને સફળ કારકિર્દીથી સૌના હૃદયમાં વિશેષ સ્થાન બનાવનાર {name_gujarati}ને વંદન.\n"
            f"ગણપતિ બાપ્પા આપને ઉત્તમ સ્વાસ્થ્ય, દીર્ઘાયુ અને અપાર સફળતા અર્પે તેવી હૃદયપૂર્વક પ્રાર્થના.\n"
            f"{ending_phrase} 🙏"
        )
        return {"wish_text": fallback, "source": "fallback"}
