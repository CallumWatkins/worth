import { expect, test } from "vitest";
import { accountUpsertInputGeneratedSchema } from "~/generated/zod/AccountUpsertInput";
import { institutionUpsertInputGeneratedSchema } from "~/generated/zod/InstitutionUpsertInput";

for (const [owner, schema] of [["account", accountUpsertInputGeneratedSchema], ["institution", institutionUpsertInputGeneratedSchema]] as const) {
  const identifiersSchema = schema.shape.identifiers;

  test(`${owner}: empty lists, international labels, and duplicate entries are preserved`, () => {
    expect(identifiersSchema.parse([])).toEqual([]);
    const identifiers = [
      { label: "支店コード", value: "００１２３" },
      { label: "رقم الحساب", value: "0012-3456" },
      { label: "Référence contrat", value: " AbC / 00-12 " },
      { label: "Référence contrat", value: " AbC / 00-12 " }
    ];
    expect(identifiersSchema.parse(identifiers)).toEqual(identifiers);
  });

  test(`${owner}: each detail requires a label and a string value, with nested field paths`, () => {
    for (const [field, message] of [["label", "Enter an identifier"], ["value", "Value must be text"]] as const) {
      const identifier: { label?: string, value?: string } = { label: "IBAN", value: "DE00 0000" };
      delete identifier[field];
      const result = identifiersSchema.safeParse([identifier]);
      expect(result.success).toBe(false);
      expect(result.error?.issues[0]?.path).toEqual([0, field]);
      expect(result.error?.issues[0]?.message).toBe(message);
    }
  });

  test(`${owner}: values can be empty or spaces while labels remain required`, () => {
    for (const value of ["", " ", "\u00A0\u3000"]) {
      const identifier = { label: "IBAN", value };
      expect(identifiersSchema.parse([identifier])).toEqual([identifier]);
      const result = identifiersSchema.safeParse([{ label: value, value: "" }]);
      expect(result.success).toBe(false);
      expect(result.error?.issues[0]?.path).toEqual([0, "label"]);
      expect(result.error?.issues[0]?.message).toBe("Enter an identifier");
    }
  });

  test(`${owner}: multiline and control characters are rejected in labels and values`, () => {
    const invalidValues = [
      "\t",
      "\n",
      "\r\n",
      "first\nsecond",
      "number\n",
      "number\r",
      "number\r\n",
      "\u0000number",
      "number\t",
      "number\u007F",
      "number\u0085",
      "number\u2028",
      "number\u2029"
    ];
    for (const field of ["label", "value"]) {
      for (const value of invalidValues) {
        const result = identifiersSchema.safeParse([{ label: "Reference", value: "000123", [field]: value }]);
        expect(result.success, `${field} must reject ${JSON.stringify(value)}`).toBe(false);
        expect(result.error?.issues[0]?.path).toEqual([0, field]);
        expect(result.error?.issues[0]?.message).toBe(field === "label" && value.trim() === ""
          ? "Enter an identifier"
          : `${field === "label" ? "Identifier" : "Value"} must be on one line without control characters`);
      }
    }
  });

  test(`${owner}: label and value limits count Unicode code points rather than UTF-16 units`, () => {
    expect(identifiersSchema.safeParse([{ label: "𠮷".repeat(80), value: "𠮷".repeat(250) }]).success).toBe(true);
    for (const [field, length, message] of [
      ["label", 81, "Identifier must be 80 characters or fewer"],
      ["value", 251, "Value must be 250 characters or fewer"]
    ] as const) {
      const result = identifiersSchema.safeParse([{ label: "Reference", value: "0012", [field]: "𠮷".repeat(length) }]);
      expect(result.success).toBe(false);
      expect(result.error?.issues[0]?.path).toEqual([0, field]);
      expect(result.error?.issues[0]?.message).toBe(message);
    }
  });

  test(`${owner}: owners can have more than 50 identifiers`, () => {
    const identifiers = Array.from({ length: 200 }, (_, index) => ({ label: `Reference ${index}`, value: `00${index}` }));
    expect(identifiersSchema.parse(identifiers)).toEqual(identifiers);
  });
}
