import { describe, it, expect } from "vitest";
import { pushViewHistory, popViewHistory, sameView } from "./viewHistory";

describe("viewHistory", () => {
  it("vuelve de Equipos a la Planilla en vivo cuando se vino desde un partido", () => {
    let stack = [];
    stack = pushViewHistory(stack, { name: "home" }, { name: "match", matchId: "m1" });
    stack = pushViewHistory(
      stack,
      { name: "match", matchId: "m1" },
      { name: "teams", teamId: "t1" },
    );
    // Cambiar de pestaña de equipo dentro de TeamsView no debe ensuciar la pila
    stack = pushViewHistory(
      stack,
      { name: "teams", teamId: "t1" },
      { name: "teams", teamId: "t2" },
    );

    const step1 = popViewHistory(stack, { name: "home" });
    expect(sameView(step1.target, { name: "match", matchId: "m1" })).toBe(true);

    const step2 = popViewHistory(step1.nextStack, { name: "home" });
    expect(sameView(step2.target, { name: "home" })).toBe(true);
  });

  it("usa el fallback cuando la pila está vacía", () => {
    const res = popViewHistory([], { name: "matches" });
    expect(sameView(res.target, { name: "matches" })).toBe(true);
    expect(res.nextStack).toEqual([]);
  });

  it("reinicia la pila al volver a home", () => {
    const stack = pushViewHistory(
      [{ name: "matches" }],
      { name: "match", matchId: "m1" },
      { name: "home" },
    );
    expect(stack).toEqual([]);
  });
});
