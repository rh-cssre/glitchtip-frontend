import type {} from "@angular/localize/init";
import { describe, expect, it } from "vitest";
import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import {
  AssigneeOption,
  AssigneeOptionsService,
} from "src/app/shared/assignee-picker/assignee-options.service";
import { AssigneeFilterComponent } from "./assignee-filter";

const person = {
  value: "user:2",
  isMe: false,
  actor: { type: "user", id: "2", name: "Ana Ruiz", email: "ana@acme.test" },
} as AssigneeOption;
const team = {
  value: "team:platform",
  isMe: false,
  actor: { type: "team", id: "9", name: "platform", slug: "platform" },
} as AssigneeOption;

function setup(value: string | null = null) {
  TestBed.configureTestingModule({
    providers: [
      {
        provide: AssigneeOptionsService,
        useValue: { members: signal([person]), teams: signal([team]) },
      },
    ],
  });
  const fixture = TestBed.createComponent(AssigneeFilterComponent);
  fixture.componentRef.setInput("value", value);
  return fixture.componentInstance;
}

describe("AssigneeFilterComponent", () => {
  // A value, not the raw term, so a pick never shows "me".
  it.each([
    ["me", "Assigned to me"],
    ["#platform", "#platform"],
    ["ana@acme.test", "Ana Ruiz"],
    [null, ""],
  ])("names %s %s", (value, label) => {
    expect(setup().labelFor(value)).toBe(label);
  });

  it("only reports a change when the value is different", () => {
    const filter = setup("me");
    const changes: (string | null)[] = [];
    filter.changed.subscribe((v) => changes.push(v));
    filter.select("me");
    filter.select("none");
    expect(changes).toEqual(["none"]);
  });
});
