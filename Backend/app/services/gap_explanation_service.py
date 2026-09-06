import json
import logging
from typing import List, Dict, Any, Optional
from google.genai import types

from app.services.ai_service import client
from app.schemas.gap_analysis import RecommendationExplanation

logger = logging.getLogger(__name__)


class GapExplanationService:
    """
    LLM-powered Hebrew explanation pipeline for smart shopping recommendations.
    Generates tailored, persuasive styling rationales detailing rescued orphan items
    and newly unlocked outfit combinations.
    """

    @classmethod
    async def generate_explanation(
        cls,
        candidate_name: str,
        candidate_category: str,
        candidate_color: str,
        rescued_items: List[Dict[str, Any]],
        completed_items: List[Dict[str, Any]],
        delta_cliques_count: int,
    ) -> RecommendationExplanation:
        """
        Generates a structured Hebrew explanation using Gemini LLM with schema enforcement.
        Falls back seamlessly to a dynamic rule-based Hebrew generator upon failure or timeout.
        """
        try:
            rescued_str = "\n".join(
                f"- {it.get('name', 'פריט')} (קטגוריה: {it.get('master_category') or it.get('category', '')}, צבע: {it.get('color_family') or it.get('color_hex', '')})"
                for it in rescued_items
            ) if rescued_items else "אין פריטים בודדים ספציפיים, אך הפריט מעשיר את המלתחה כולה."

            paired_str = "\n".join(
                f"- {it.get('name', 'פריט')} ({it.get('master_category') or it.get('category', '')})"
                for it in completed_items[:4]
            ) if completed_items else "פריטי הבסיס בארון."

            user_prompt = (
                f"פריט קניות מומלץ: {candidate_name} (קטגוריה: {candidate_category}, צבע: {candidate_color})\n\n"
                f"פריטים בודדים בארון המשתמש שהפריט הזה 'מציל' ומחבר ללוקים שלמים:\n{rescued_str}\n\n"
                f"פריטים נוספים בארון שמשתלבים איתו:\n{paired_str}\n\n"
                f"כמות אאוטפיטים שלמים חדשים שנפתחים: {delta_cliques_count}\n\n"
                "אנא הפק הסבר סטיילינג מקצועי, משכנע ושיקי בעברית לפי הסכמה."
            )

            system_instruction = (
                "אתה סטייליסט אישי מקצועי, חד ושנון באפליקציית אופנה חכמה. "
                "תפקידך לנתח המלצת קנייה של פריט חסר במלתחה, ולהסביר למשתמש בדיוק מדוע כדאי לו לרכוש את הפריט, "
                "אילו פריטים ששכבו בארון ללא שימוש הפריט הזה 'מציל' ומשמיש, וכמה לוקים חדשים ושלמים נפתחים כעת. "
                "עליך להחזיר JSON תקין ומדויק בלבד בעברית לפי הסכמה הנדרשת: "
                "1. headline: כותרת קצרה, שנונה וממגנטת במשפט אחד. "
                "2. explanation: הסבר משכנע, מנומק ומחמיא של 2-3 משפטים בעברית המפרט את הפריטים שניצלו ואת הלוקים שנפתחו. "
                "3. styling_tip: טיפ סטיילינג קונקרטי, שיקי ופרקטי איך ללבוש ולשלב את הפריט עם פריטי הארון הקיימים."
            )

            logger.info(f"Generating Hebrew explanation for candidate '{candidate_name}' via Gemini...")

            response = await client.aio.models.generate_content(
                model='gemini-2.5-flash',
                contents=[user_prompt],
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    response_schema=RecommendationExplanation,
                    system_instruction=system_instruction,
                    temperature=0.7,
                )
            )

            if response and response.text:
                data = json.loads(response.text)
                return RecommendationExplanation(
                    headline=data.get("headline", "").strip() or f"השדרוג המדויק לארון שלך: {candidate_name}",
                    explanation=data.get("explanation", "").strip() or f"הוספת {candidate_name} פותחת עוד {delta_cliques_count} שילובים חדשים.",
                    styling_tip=data.get("styling_tip", "").strip() or f"שלבו את {candidate_name} עם פריטי הבסיס שלכם למראה נקי ומלא ביטחון.",
                )

        except Exception as e:
            logger.warning(f"Gemini explanation generation failed for '{candidate_name}', using fallback: {str(e)}")

        # High-utility Hebrew rule-based fallback
        return cls._create_fallback_explanation(
            candidate_name=candidate_name,
            candidate_category=candidate_category,
            rescued_items=rescued_items,
            completed_items=completed_items,
            delta_cliques_count=delta_cliques_count,
        )

    @classmethod
    def _create_fallback_explanation(
        cls,
        candidate_name: str,
        candidate_category: str,
        rescued_items: List[Dict[str, Any]],
        completed_items: List[Dict[str, Any]],
        delta_cliques_count: int,
    ) -> RecommendationExplanation:
        """
        Constructs a tailored, natural Hebrew rule-based explanation when the LLM is unreachable.
        """
        rescued_names = [it.get("name", "פריט בודד") for it in rescued_items]
        paired_names = [it.get("name", "פריט מהארון") for it in completed_items]

        if rescued_names:
            rescued_str = " ו-".join(rescued_names[:2])
            headline = f"החוליה החסרה שתשחרר לך את {rescued_str}!"
            explanation = (
                f"רכישת {candidate_name} פותרת בדיוק את צוואר הבקבוק במלתחה שלך. "
                f"הפריט מחבר את {rescued_str} ששכבו בארון ללא התאמה מושלמת, ויוצר {delta_cliques_count} לוקים חדשים ומגוונים."
            )
        else:
            headline = f"השדרוג המושלם: עוד {delta_cliques_count} לוקים חדשים במלתחה"
            explanation = (
                f"הוספת {candidate_name} מעניקה עומק וגמישות מרבית לארון הבגדים שלך, "
                f"ומשתלבת בקלות עם פריטי הבסיס הקיימים ליצירת מגוון רחב של תלבושות שלמות."
            )

        partner = paired_names[0] if paired_names else "מכנסיים או חצאית בייסיק"
        styling_tip = f"שלבו את {candidate_name} יחד עם {partner} למראה אלגנטי, נקי ומאוזן שמתאים מבוקר ועד ערב."

        return RecommendationExplanation(
            headline=headline,
            explanation=explanation,
            styling_tip=styling_tip,
        )
