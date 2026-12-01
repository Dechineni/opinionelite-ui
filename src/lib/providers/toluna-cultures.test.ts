import { describe, expect, it } from "vitest";
import { parsePanelGuids, serializePanelGuids, TOLUNA_EXTRA_CULTURES } from "./toluna-cultures";

describe("toluna extra countries", () => {
  it("covers AU, ES, MX, FR, DE", () => {
    expect(Object.keys(TOLUNA_EXTRA_CULTURES).sort()).toEqual(["AU", "DE", "ES", "FR", "MX"]);
  });
  it("parses and upper-cases the panel GUID map, ignoring blanks and bad JSON", () => {
    expect(parsePanelGuids('{"au":" g1 ","DE":"","FR":"g3"}')).toEqual({ AU: "g1", FR: "g3" });
    expect(parsePanelGuids("not json")).toEqual({});
    expect(parsePanelGuids(null)).toEqual({});
    expect(parsePanelGuids("[1,2]")).toEqual({});
  });
  it("serializes to null when nothing is filled in", () => {
    expect(serializePanelGuids({ AU: " ", ES: "" })).toBeNull();
    expect(serializePanelGuids({ AU: "g1", ES: "" })).toBe('{"AU":"g1"}');
  });
});
