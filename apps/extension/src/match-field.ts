export interface FieldMeta {
  name?: string;
  id?: string;
  type?: string;
  placeholder?: string;
  autocomplete?: string;
  label?: string;
  ariaLabel?: string;
}

export type MatchedDomain =
  | "idcard"
  | "phone"
  | "bankcard"
  | "uscc"
  | "cn_plate"
  | "intl_phone"
  | "intl_payment"
  | "intl_tax_id"
  | "web_net"
  | "finance-time"
  | "text-security";

function haystack(meta: FieldMeta): string {
  return [
    meta.name,
    meta.id,
    meta.type,
    meta.placeholder,
    meta.autocomplete,
    meta.label,
    meta.ariaLabel,
  ]
    .filter((part): part is string => typeof part === "string" && part.length > 0)
    .join(" ")
    .toLowerCase();
}

function has(text: string, pattern: RegExp): boolean {
  return pattern.test(text);
}

export function matchFieldDomain(meta: FieldMeta): MatchedDomain | null {
  const text = haystack(meta);
  if (!text) {
    return null;
  }
  if (has(text, /身份证|身份証|id[\s_-]?card|identity[\s_-]?card|national[\s_-]?id/)) {
    return "idcard";
  }
  if (has(text, /统一社会信用|信用代码|uscc|credit[\s_-]?code/)) {
    return "uscc";
  }
  if (has(text, /车牌|号牌|license[\s_-]?plate|plate[\s_-]?(no|number)?/)) {
    return "cn_plate";
  }
  if (has(text, /银行卡|借记卡|银联|bank[\s_-]?card|union[\s_-]?pay|卡号/)) {
    return "bankcard";
  }
  if (
    has(
      text,
      /\biban\b|swift|bic|visa|mastercard|amex|credit[\s_-]?card|cc-number|card[\s_-]?number/,
    )
  ) {
    return "intl_payment";
  }
  if (has(text, /\bssn\b|social[\s_-]?security|\bein\b|税号|\bvat\b/)) {
    return "intl_tax_id";
  }
  if (has(text, /国际电话|e\.?164|intl[\s_-]?phone|international[\s_-]?phone/)) {
    return "intl_phone";
  }
  if (has(text, /手机|手机号|移动电话/) || meta.type === "tel" || has(text, /\bmobile\b/)) {
    if (has(text, /\+|国际|e\.?164|country/)) {
      return "intl_phone";
    }
    return "phone";
  }
  if (has(text, /\bphone\b|\btel\b|电话/)) {
    if (has(text, /\+|国际|e\.?164/)) {
      return "intl_phone";
    }
    return "phone";
  }
  if (meta.type === "email" || has(text, /e-?mail|邮箱|autocomplete.?email/)) {
    return "web_net";
  }
  if (meta.type === "url" || has(text, /\burl\b|网址|website|homepage/)) {
    return "web_net";
  }
  if (has(text, /\bipv6\b|\bipv4\b|\bip[\s_-]?addr|\bip\b/)) {
    return "web_net";
  }
  if (has(text, /金额|amount|money|price|价格|cny|rmb/)) {
    return "finance-time";
  }
  if (has(text, /姓名|名字|\bname\b|username|full[\s_-]?name|备注|comment/)) {
    return "text-security";
  }
  return null;
}
