import { describe, expect, it } from "vitest";
import { IssueActor } from "./interfaces";
import {
  assignedFilter,
  assignedValueFor,
  withAssignedFilter,
} from "./assignee-query";

describe("assignedFilter", () => {
  it.each([
    ["is:unresolved assigned:me timeout", "me"],
    ["assigned:#platform", "#platform"],
    ["is:unresolved", null],
    [undefined, null],
    ["assigned:", null],
    ['message:"a assigned:me b"', null],
  ])("reads %s as %s", (query, value) => {
    expect(assignedFilter(query)).toBe(value);
  });
});

describe("withAssignedFilter", () => {
  it.each([
    // Before free text, which the backend reads last
    ["is:unresolved timeout", "me", "is:unresolved assigned:me timeout"],
    // Replaces an existing term instead of adding a second
    ["assigned:me is:resolved", "none", "is:resolved assigned:none"],
    ["is:unresolved assigned:me", null, "is:unresolved"],
    // Quoted values stay whole, spaces included
    ['browser:"X Y"', "me", 'browser:"X Y" assigned:me'],
    ['browser:"X Y" "a  b"', "me", 'browser:"X Y" assigned:me "a  b"'],
    ['message:"a assigned:me b"', null, 'message:"a assigned:me b"'],
    // An open quote splits at spaces, so the term goes before the bare word
    ['browser:"X Y', "me", 'browser:"X assigned:me Y'],
  ])("sets %s to %s", (query, value, expected) => {
    expect(withAssignedFilter(query, value)).toBe(expected);
  });
});

describe("assignedValueFor", () => {
  it.each<[IssueActor, string]>([
    [
      { type: "team", id: "9", name: "platform", slug: "platform" },
      "#platform",
    ],
    [{ type: "team", id: "9", name: "backend" }, "#backend"],
    [
      { type: "user", id: "2", name: "Ana", email: "ana@acme.test" },
      "ana@acme.test",
    ],
    [{ type: "user", id: "2", name: "Ana" }, "2"],
  ])("gives %o the value %s", (actor, value) => {
    expect(assignedValueFor(actor)).toBe(value);
  });
});
