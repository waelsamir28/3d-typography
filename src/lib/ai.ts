// AI Style Assistant: offline Smart Presets engine (keyword intent → real settings) + optional Gemini cloud assistant
import { SCENES, STYLES, TEMPLATES, type StylePatch } from './presets';
import { FONTS } from './fonts';
import type { DeepPartial, Layer, SceneSettings } from './types';

export interface Plan {
  base?: string;               // template/style id
  fontId?: string; text?: string; sceneId?: string;
  mat?: DeepPartial<Layer['mat']>; geo?: DeepPartial<Layer['geo']>; deform?: DeepPartial<Layer['deform']>;
  scene?: DeepPartial<SceneSettings>;
  reasons: string[]; source: 'local' | 'gemini';
}

const has = (s: string, words: string[]) => words.some((w) => s.includes(w));
const AR = /[\u0600-\u06FF]/;

export function localPlan(promptRaw: string): Plan {
  const s = promptRaw.toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
  const r: string[] = []; const plan: Plan = { reasons: r, source: 'local' };
  const quoted = promptRaw.match(/["“«'](.+?)["”»']/);
  if (quoted) { plan.text = quoted[1].trim(); r.push(`Text: "${plan.text}"`); }
  const arabic = AR.test(plan.text ?? '') || (!quoted && AR.test(promptRaw) && false);

  let base = 'royal-gold'; let why = 'Luxury gold is the default for premium titles';
  if (has(s, ['rose', 'وردي', 'روز'])) { base = 'rose-gold'; why = 'Rose-gold request'; }
  else if (has(s, ['black chrome', 'كروم اسود', 'اسود لامع', 'black metal'])) { base = 'black-chrome'; why = 'Glossy black metal request'; }
  else if (has(s, ['chrome', 'كروم', 'liquid', 'سائل', 'mirror', 'مرايا', 'فضي', 'silver'])) { base = 'liquid-chrome'; why = 'Liquid chrome / mirror silver request'; }
  else if (has(s, ['brushed', 'مصقول', 'المنيوم', 'aluminum'])) { base = 'brushed-metal'; why = 'Brushed metal request'; }
  else if (has(s, ['rough', 'خشن', 'صدا', 'industrial', 'صناعي', 'copper', 'نحاس', 'rust'])) { base = 'copper-industrial'; why = 'Rough industrial metal → hammered copper surface'; }
  else if (has(s, ['diamond', 'الماس', 'جواهر', 'jewel', 'sparkl', 'لمعان متعدد'])) { base = 'diamond-luxury'; why = 'Diamond / sparkle request'; }
  else if (has(s, ['ice', 'frozen', 'جليد', 'ثلج', 'متجمد'])) { base = 'frozen-ice'; why = 'Frozen / icy glass request'; }
  else if (has(s, ['emerald', 'زمرد', 'اخضر فاخر'])) { base = 'emerald-luxury'; why = 'Emerald jewel request'; }
  else if (has(s, ['ruby', 'ياقوت', 'fire', 'نار', 'احمر لامع'])) { base = 'ruby-fire'; why = 'Ruby / fire request'; }
  else if (has(s, ['lava', 'magma', 'بركان', 'حمم'])) { base = 'lava-magma'; why = 'Lava / magma request'; }
  else if (has(s, ['retro', 'vintage', 'قديم', 'كلاسيك', 'ريترو'])) { base = 'retro-marquee'; why = 'Retro marquee with long-shadow extrusion'; }
  else if (has(s, ['clay', 'صلصال', 'cute', 'لطيف'])) { base = 'soft-clay'; why = 'Soft clay look'; }
  else if (has(s, ['platinum', 'بلاتين', 'frost'])) { base = 'platinum-ice'; why = 'Platinum / frosted metal request'; }
  else if (has(s, ['hologram', 'هولوجرام', 'rainbow', 'قوس قزح'])) { base = 'hologram-chrome'; why = 'Holographic chrome request'; }
  else if (has(s, ['carbon', 'كربون', 'racing', 'سباق'])) { base = 'carbon-racing'; why = 'Carbon racing request'; }
  else if (has(s, ['اسود وذهبي', 'black and gold', 'black gold'])) { base = 'black-gold-royal'; why = 'Black & gold request'; }
  else if (has(s, ['glass', 'زجاج', 'crystal', 'كريستال', 'شفاف', 'transparent'])) { base = 'crystal-glass'; why = 'Glass / crystal request'; }
  else if (has(s, ['neon', 'نيون', 'glow', 'توهج', 'game', 'gaming', 'العاب', 'cyber', 'لازر', 'laser', 'esport'])) { base = 'neon-energy'; why = 'Neon / gaming look'; }
  else if (has(s, ['candy', 'حلوي', 'bubble', 'فقاعات', 'منتفخ', 'inflat', 'jelly', 'جيلي', 'cartoon', 'كرتون', 'kids', 'اطفال'])) { base = 'premium-candy'; why = 'Playful inflated candy look'; }
  else if (has(s, ['gold', 'ذهب', 'فاخر', 'luxury', 'royal', 'ملكي'])) { base = 'royal-gold'; why = 'Gold / luxury request'; }
  plan.base = base; r.push(`Material & style: ${TEMPLATES.find((t) => t.id === base)?.name} — ${why}`);

  const sale = has(s, ['sale', 'discount', 'تخفيض', 'خصم', 'عرض', 'offer', 'اعلان', 'اعلاني', 'promo']);
  if (sale) {
    plan.geo = { depth: 0.85, bevelDepth: 0.12, bevelSize: 0.08 }; plan.deform = { perspective: 0.18, skew: -6 };
    if (!plan.text) plan.text = AR.test(promptRaw) ? 'تخفيضات' : 'MEGA SALE';
    plan.mat = { faceColor: '#ffd23f', sideColor: '#c1121f', rimColor: '#fff1a8', metalness: 0.9, roughness: 0.14 };
    plan.scene = { fx: { bloom: { on: true, strength: 0.35 }, sweep: { on: true, speed: 0.4, intensity: 60 } } };
    r.push('Advertising headline: deep extrusion, perspective + italic skew, gold/red palette, animated shine sweep');
  }
  if (has(s, ['game', 'gaming', 'العاب', 'esport'])) { plan.fontId = 'righteous'; plan.deform = { ...plan.deform, skew: -10 }; plan.sceneId = 'neon-cyber-room'; r.push('Gaming logo: Righteous font, italic skew, Cyberpunk scene'); }
  if (has(s, ['cinematic', 'سينمائي', 'cinema', 'سينما'])) { plan.sceneId = 'cinematic-spotlight'; plan.scene = { ...(plan.scene ?? {}), exposure: 0.95 }; r.push('Cinematic lighting: spotlight scene, strong rim light, soft bloom'); }
  if (has(s, ['white background', 'خلفيه بيضاء', 'minimal', 'بسيط'])) { plan.sceneId = 'white-minimal'; r.push('Scene: White Minimal Studio'); }
  if (has(s, ['podium', 'منصه'])) { plan.sceneId = 'gold-podium'; r.push('Scene: Luxury Gold Podium'); }
  if (has(s, ['deep', 'عميق', 'سميك', 'thick', 'bold'])) { plan.geo = { ...plan.geo, depth: 0.95 }; r.push('Deeper extrusion (0.95 em)'); }
  if (has(s, ['thin', 'رفيع', 'flat', 'مسطح'])) { plan.geo = { ...plan.geo, depth: 0.2 }; r.push('Shallow extrusion (0.2 em)'); }
  if (has(s, ['soft', 'ناعم', 'round', 'مستدير', 'smooth'])) { plan.geo = { ...plan.geo, bevelDepth: 0.15, bevelSize: 0.1, bevelSegments: 10 }; r.push('Large rounded bevel (10 segments)'); }
  if (has(s, ['matte', 'مطفي', 'مطفأ'])) { plan.mat = { ...plan.mat, roughness: 0.6, clearcoat: 0 }; r.push('Matte finish'); }
  if (has(s, ['shiny', 'لامع', 'glossy'])) { plan.mat = { ...plan.mat, roughness: 0.05, clearcoat: 1 }; r.push('High-gloss finish'); }

  if (!plan.fontId) {
    const useAr = arabic || AR.test(promptRaw);
    if (useAr) { plan.fontId = base === 'royal-gold' || base === 'diamond-luxury' ? 'reem-kufi' : base === 'premium-candy' ? 'marhey' : 'lalezar'; r.push(`Font: ${FONTS.find((f) => f.id === plan.fontId)?.name} (Arabic display font)`); }
    else { plan.fontId = base === 'royal-gold' || base === 'diamond-luxury' || base === 'rose-gold' ? 'cinzel' : base === 'premium-candy' ? 'righteous' : base === 'neon-energy' ? 'righteous' : 'anton'; r.push(`Font: ${FONTS.find((f) => f.id === plan.fontId)?.name}`); }
  }
  r.push('Bevel, lighting rig, reflections and soft contact shadows are set by the chosen template — all editable afterwards.');
  return plan;
}

export const TEMPLATE_IDS = TEMPLATES.map((t) => t.id); export const STYLE_IDS = STYLES.map((t) => t.id); export const SCENE_IDS = SCENES.map((t) => t.id);

const SYSTEM = `You are the style engine of a 3D typography studio. Reply with ONE JSON object only (no markdown).
Schema: {"base": one of [${TEMPLATE_IDS.concat(STYLE_IDS).join(',')}], "sceneId": optional one of [${SCENE_IDS.join(',')}], "fontId": one of [${FONTS.map((f) => f.id).join(',')}], "text": optional string,
"mat": optional {faceColor,sideColor,rimColor (hex), metalness 0-1, roughness 0-1, clearcoat 0-1, emissive (hex), emissiveIntensity 0-4, iridescence 0-1},
"geo": optional {depth 0.05-1.5, bevelDepth 0-0.25, bevelSize 0-0.14, bevelSegments 1-10, inflate 0-2},
"deform": optional {bend -90..90, skew -30..30, wave -1..1, twist -90..90, perspective -0.6..0.6},
"reasons": string[] (short, explain font/material/depth/bevel/lighting/reflection/shadow choices)}.
Use Arabic fonts (cairo, lalezar, reem-kufi, marhey, noto-kufi...) only for Arabic text.`;

export async function geminiPlan(prompt: string, key: string, model: string): Promise<Plan> {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({ systemInstruction: { parts: [{ text: SYSTEM }] }, contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0.7 } }),
  });
  if (!res.ok) throw new Error(`Gemini ${res.status}: ${(await res.text()).slice(0, 160)}`);
  const j = await res.json();
  const txt: string = j.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
  const o = JSON.parse(txt.replace(/^```json|```$/g, ''));
  const known = new Set(TEMPLATE_IDS.concat(STYLE_IDS));
  return {
    base: known.has(o.base) ? o.base : 'royal-gold', sceneId: SCENE_IDS.includes(o.sceneId) ? o.sceneId : undefined,
    fontId: FONTS.some((f) => f.id === o.fontId) ? o.fontId : undefined, text: typeof o.text === 'string' ? o.text.slice(0, 80) : undefined,
    mat: o.mat, geo: o.geo, deform: o.deform, reasons: Array.isArray(o.reasons) ? o.reasons.map(String) : ['Generated by Gemini'], source: 'gemini',
  };
}

export type { StylePatch };
