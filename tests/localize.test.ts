import da from "../src/locales/da.json";
import en from "../src/locales/en.json";
import { localize } from "../src/locales/localize";

function collectStrings(tree: object, prefix = ""): Record<string, string> {
  return Object.fromEntries(
    Object.entries(tree).flatMap(([key, value]) => {
      const path = prefix ? `${prefix}.${key}` : key;
      return typeof value === "string" ? [[path, value]] : Object.entries(collectStrings(value, path));
    }),
  );
}

describe("Danish localization", () => {
  it("translates every English locale entry and preserves substitution tokens", () => {
    const english = collectStrings(en);
    const danish = collectStrings(da);

    expect(Object.keys(danish).sort()).toEqual(Object.keys(english).sort());
    for (const [key, value] of Object.entries(english)) {
      const placeholders = value.match(/\{\w+\}|%s/g) ?? [];
      expect(danish[key].trim()).not.toBe("");
      expect(danish[key].match(/\{\w+\}|%s/g) ?? []).toEqual(placeholders);
    }
  });

  it("uses Danish departure headers", () => {
    expect(localize("card.list-header.line", "da")).toBe("Rute");
    expect(localize("card.list-header.station-name", "da")).toBe("Stoppested");
    expect(localize("card.list-header.time-diff", "da")).toBe("Afg. om");
    expect(localize("card.list-header.delay", "da")).toBe("Forsink.");
  });

  it("localizes newly translatable labels and substitutes minutes", () => {
    expect(localize("card.default-title", "da")).toBe("Afgange");
    expect(localize("card.editor.themeOptions.dark", "da")).toBe("Mørk");
    expect(localize("card.scroll.next", "da")).toBe("Næste afgang");
    expect(localize("card.popup.in-minutes", "da", { min: "3" })).toBe("om 3 min");
  });

  it("preserves English fallbacks and existing translations", () => {
    expect(localize("card.editor.orientationOptions.vertical", "de")).toBe("Vertical");
    expect(localize("card.list-header.line", "de")).toBe("Linie");
    expect(localize("card.list-header.line", "unsupported")).toBe("Line");
  });
});
