import type { GuestLang } from "@/lib/appliances/types";

/** Fixed guest UI strings (not AI-translated). */
const T = {
  en: { appliances: "Appliances", onDevice: "On the device", steps: "How to use", safety: "Safety", translating: "Translation in progress. Showing English for now.", checkEnglish: "Please also read the English", danger: "Careful", empty: "Nothing here yet.", copy: "Copy", copied: "Copied", guideTranslating: "Translation in progress. Some parts are shown in the original language." },
  ko: { appliances: "가전 사용법", onDevice: "기기 표기", steps: "사용 방법", safety: "안전 주의", translating: "번역 중이에요. 지금은 영어로 보여 드려요.", checkEnglish: "영어 설명도 꼭 확인해 주세요", danger: "주의", empty: "아직 내용이 없어요.", copy: "복사", copied: "복사됨", guideTranslating: "번역 중이에요. 일부는 원문으로 보여 드려요." },
  ja: { appliances: "家電の使い方", onDevice: "本体の表示", steps: "使い方", safety: "安全のために", translating: "翻訳中です。いまは英語で表示しています。", checkEnglish: "英語の説明もご確認ください", danger: "注意", empty: "まだ内容がありません。", copy: "コピー", copied: "コピーしました", guideTranslating: "翻訳中です。一部は原文で表示しています。" },
  "zh-Hans": { appliances: "电器使用说明", onDevice: "机身标注", steps: "使用方法", safety: "安全提示", translating: "正在翻译，暂时显示英文。", checkEnglish: "请同时阅读英文说明", danger: "注意", empty: "暂无内容。", copy: "复制", copied: "已复制", guideTranslating: "正在翻译，部分内容暂以原文显示。" },
  es: { appliances: "Electrodomésticos", onDevice: "En el aparato", steps: "Cómo usarlo", safety: "Seguridad", translating: "Traducción en curso. Por ahora se muestra en inglés.", checkEnglish: "Lee también el texto en inglés", danger: "Cuidado", empty: "Aún no hay contenido.", copy: "Copiar", copied: "Copiado", guideTranslating: "Traducción en curso. Algunas partes se muestran en el idioma original." },
  de: { appliances: "Geräte", onDevice: "Am Gerät", steps: "So geht's", safety: "Sicherheit", translating: "Übersetzung läuft. Vorerst auf Englisch.", checkEnglish: "Bitte auch den englischen Text lesen", danger: "Achtung", empty: "Noch keine Inhalte.", copy: "Kopieren", copied: "Kopiert", guideTranslating: "Übersetzung läuft. Einige Teile werden in der Originalsprache angezeigt." },
  fr: { appliances: "Appareils", onDevice: "Sur l'appareil", steps: "Mode d'emploi", safety: "Sécurité", translating: "Traduction en cours. Affichage en anglais pour l'instant.", checkEnglish: "Lisez aussi le texte en anglais", danger: "Attention", empty: "Rien pour l'instant.", copy: "Copier", copied: "Copié", guideTranslating: "Traduction en cours. Certaines parties sont affichées dans la langue d'origine." },
  pt: { appliances: "Eletrodomésticos", onDevice: "No aparelho", steps: "Como usar", safety: "Segurança", translating: "Tradução em andamento. Mostrando em inglês por enquanto.", checkEnglish: "Leia também o texto em inglês", danger: "Cuidado", empty: "Nada aqui ainda.", copy: "Copiar", copied: "Copiado", guideTranslating: "Tradução em andamento. Algumas partes aparecem no idioma original." },
} satisfies Record<GuestLang, Record<string, string>>;

export function ui(lang: GuestLang) {
  return T[lang];
}
