import type { DomainName } from "@talonlabs/bvakit-core";

export interface MenuLeaf {
  id: string;
  title: string;
  domain: DomainName;
  caseId: string;
  composeWith?: { domain: DomainName; caseId: string };
}

export interface MenuGroup {
  id: string;
  title: string;
  items: MenuLeaf[];
}

export const MENU_ROOT_ID = "bvakit-root";
export const MENU_ROOT_TITLE = "bvakit 填入边界值 / Fill Boundary Value";

export const MENU_GROUPS: MenuGroup[] = [
  {
    id: "idcard",
    title: "身份证",
    items: [
      { id: "idcard-valid", title: "合法18位", domain: "idcard", caseId: "idcard-001" },
      { id: "idcard-before18", title: "满18岁前一天", domain: "idcard", caseId: "idcard-004" },
      { id: "idcard-bad-check", title: "校验位错1位", domain: "idcard", caseId: "idcard-011" },
      { id: "idcard-bad-date", title: "非法日期", domain: "idcard", caseId: "idcard-013" },
    ],
  },
  {
    id: "phone",
    title: "手机号",
    items: [
      { id: "phone-cmcc", title: "三网合法", domain: "phone", caseId: "phone-001" },
      { id: "phone-mvno", title: "170虚商", domain: "phone", caseId: "phone-005" },
      { id: "phone-short", title: "10位过短", domain: "phone", caseId: "phone-012" },
      { id: "phone-e164", title: "E.164国际", domain: "intl_phone", caseId: "intl_phone-001" },
    ],
  },
  {
    id: "payment",
    title: "银行卡与支付",
    items: [
      { id: "pay-unionpay", title: "银联Luhn合法", domain: "bankcard", caseId: "bankcard-001" },
      { id: "pay-visa", title: "Visa", domain: "intl_payment", caseId: "intl_payment-001" },
      { id: "pay-luhn-bad", title: "Luhn错位", domain: "bankcard", caseId: "bankcard-010" },
      { id: "pay-iban", title: "IBAN合法", domain: "intl_payment", caseId: "intl_payment-006" },
      { id: "pay-iban-bad", title: "IBAN错位", domain: "intl_payment", caseId: "intl_payment-017" },
    ],
  },
  {
    id: "docs",
    title: "车牌与证件",
    items: [
      { id: "plate-nev", title: "新能源绿牌", domain: "cn_plate", caseId: "cn_plate-003" },
      { id: "plate-io", title: "禁用I·O反例", domain: "cn_plate", caseId: "cn_plate-015" },
      { id: "uscc-valid", title: "统一社会信用代码", domain: "uscc", caseId: "uscc-001" },
      { id: "ssn-blocked", title: "美国SSN禁段", domain: "intl_tax_id", caseId: "intl_tax_id-008" },
    ],
  },
  {
    id: "text",
    title: "文本与安全",
    items: [
      {
        id: "text-rare-emoji",
        title: "4字节生僻字+Emoji",
        domain: "text-security",
        caseId: "text-security-004",
        composeWith: { domain: "text-security", caseId: "text-security-007" },
      },
      { id: "text-zw", title: "零宽字符", domain: "text-security", caseId: "text-security-009" },
      { id: "text-256", title: "256超长串", domain: "text-security", caseId: "text-security-011" },
      { id: "text-xss", title: "XSS探针", domain: "text-security", caseId: "text-security-014" },
      { id: "text-sqli", title: "SQLi探针", domain: "text-security", caseId: "text-security-015" },
    ],
  },
];

export function findMenuLeaf(id: string): MenuLeaf | undefined {
  for (const group of MENU_GROUPS) {
    const found = group.items.find((item) => item.id === id);
    if (found) {
      return found;
    }
  }
  return undefined;
}
