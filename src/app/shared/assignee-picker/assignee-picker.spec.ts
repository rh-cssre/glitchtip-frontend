import type {} from "@angular/localize/init";
import { describe, expect, it, vi } from "vitest";
import { Component, signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { MatMenuModule, MatMenuTrigger } from "@angular/material/menu";
import { By } from "@angular/platform-browser";
import {
  AssigneeOption,
  AssigneeOptionsService,
} from "./assignee-options.service";
import { IssueActor } from "src/app/issues/interfaces";
import { AssigneePickerComponent } from "./assignee-picker";

const person = (id: string, name: string, email: string, isMe = false) =>
  ({
    value: `user:${id}`,
    isMe,
    actor: { type: "user", id, name, email },
  }) as AssigneeOption;

function provideOptions() {
  return {
    providers: [
      {
        provide: AssigneeOptionsService,
        useValue: {
          members: signal([
            person("1", "Me", "me@acme.test", true),
            person("2", "Ana Ruiz", "ana@acme.test"),
          ]),
          teams: signal([
            {
              value: "team:platform",
              isMe: false,
              actor: {
                type: "team",
                id: "9",
                name: "platform",
                slug: "platform",
              },
            },
          ]),
          me: signal(person("1", "Me", "me@acme.test", true)),
          loading: signal(false),
          failed: signal(false),
          load: vi.fn(),
        },
      },
    ],
  };
}

const SHORTCUTS = [
  { value: null, label: "Any assignee" },
  { value: "none", label: "Unassigned" },
];

function setup(shortcuts: typeof SHORTCUTS = []) {
  TestBed.configureTestingModule(provideOptions());
  const fixture = TestBed.createComponent(AssigneePickerComponent);
  fixture.componentRef.setInput("shortcuts", shortcuts);
  return fixture.componentInstance;
}

@Component({
  imports: [MatMenuModule, AssigneePickerComponent],
  template: `
    <button type="button" [matMenuTriggerFor]="picker.menu()">Assignee</button>
    <gt-assignee-picker
      #picker="gtAssigneePicker"
      [current]="current"
      [shortcuts]="shortcuts"
    />
  `,
})
class PickerHost {
  shortcuts: { value: string | null; label: string }[] = [];
  current: IssueActor = {
    type: "user",
    id: "2",
    name: "Ana Ruiz",
    email: "ana@acme.test",
  };
}

async function openMenu(fixture: ReturnType<typeof TestBed.createComponent>) {
  fixture.nativeElement.querySelector("button").click();
  await fixture.whenStable();
  // Let the picker's own focus-on-open run first, as it does before anyone types.
  await new Promise((resolve) => setTimeout(resolve));
  const input = document.querySelector<HTMLInputElement>(".filter__input")!;
  input.focus();
  return input;
}

// The menu's key manager reads keyCode, which jsdom leaves at 0.
const KEY_CODES: Record<string, number> = {
  ArrowDown: 40,
  Enter: 13,
  Escape: 27,
  Tab: 9,
};

function keydown(target: EventTarget, key: string) {
  const event = new KeyboardEvent("keydown", {
    key,
    bubbles: true,
    cancelable: true,
  });
  Object.defineProperty(event, "keyCode", { get: () => KEY_CODES[key] ?? 0 });
  target.dispatchEvent(event);
  return event;
}

async function openHost() {
  TestBed.configureTestingModule(provideOptions());
  const fixture = TestBed.createComponent(PickerHost);
  await fixture.whenStable();
  return fixture;
}

function focusedRow() {
  return (document.activeElement as HTMLElement).textContent?.trim();
}

describe("AssigneePickerComponent", () => {
  it("keeps me out of Members, since Assign to me covers it", () => {
    const picker = setup();
    expect(picker.list().members.map((m) => m.actor.name)).toEqual([
      "Ana Ruiz",
    ]);
    expect(picker.showMe()).toBe(true);
  });

  it("filters people by name or email and teams by slug", () => {
    const picker = setup();
    picker.query.set("ana@");
    expect(picker.list().members.length).toBe(1);
    expect(picker.list().teams.length).toBe(0);
    expect(picker.showMe()).toBe(false);
    picker.query.set("PLAT");
    expect(picker.list().teams.length).toBe(1);
    expect(picker.list().members.length).toBe(0);
  });

  it("shows shortcuts in place of Assign to me, filtered by label", () => {
    const picker = setup(SHORTCUTS);
    expect(picker.showMe()).toBe(false);
    picker.query.set("unass");
    expect(picker.visibleShortcuts().map((s) => s.label)).toEqual([
      "Unassigned",
    ]);
  });

  it("picks the first matching shortcut on Enter", async () => {
    const fixture = await openHost();
    fixture.componentInstance.shortcuts = SHORTCUTS;
    await fixture.whenStable();
    const picker = fixture.debugElement.children[1].componentInstance;
    const shortcut = vi.fn();
    picker.shortcutPicked.subscribe(shortcut);
    const input = await openMenu(fixture);
    picker.query.set("unass");
    keydown(input, "Enter");
    expect(shortcut).toHaveBeenCalledWith("none");
  });

  it("says so when nothing matches", () => {
    const picker = setup();
    picker.query.set("nobody");
    expect(picker.noMatches()).toBe(true);
  });

  it("emits null from Unassign", async () => {
    const fixture = await openHost();
    const picker = fixture.debugElement.children[1].componentInstance;
    const picked = vi.fn();
    picker.picked.subscribe(picked);
    await openMenu(fixture);
    const unassign = [
      ...document.querySelectorAll<HTMLElement>("[mat-menu-item]"),
    ].find((row) => row.textContent?.includes("Unassign"))!;
    unassign.click();
    expect(picked).toHaveBeenCalledWith({ value: null, actor: null });
  });

  it("keeps typed letters out of the menu's type-ahead", async () => {
    const fixture = await openHost();
    const input = await openMenu(fixture);
    keydown(input, "a");
    await fixture.whenStable();
    expect(document.activeElement).toBe(input);
  });

  it("loads people when opened and picks the first match on Enter", async () => {
    const fixture = await openHost();
    const picker = fixture.debugElement.children[1].componentInstance;
    const picked = vi.fn();
    picker.picked.subscribe(picked);
    const input = await openMenu(fixture);
    expect(TestBed.inject(AssigneeOptionsService).load).toHaveBeenCalled();
    picker.query.set("plat");
    expect(keydown(input, "Enter").defaultPrevented).toBe(true);
    expect(picked).toHaveBeenCalledWith(
      expect.objectContaining({ value: "team:platform" }),
    );
    const trigger = fixture.debugElement
      .query(By.directive(MatMenuTrigger))
      .injector.get(MatMenuTrigger);
    expect(trigger.menuOpen).toBe(false);
  });

  it("moves ArrowDown from the filter to the first row on every open", async () => {
    const fixture = await openHost();
    for (let open = 0; open < 2; open++) {
      const input = await openMenu(fixture);
      keydown(input, "ArrowDown");
      await fixture.whenStable();
      expect(focusedRow()).toContain("Assign to me");
      keydown(document.activeElement!, "Escape");
      await fixture.whenStable();
    }
  });

  it("marks the current assignee as the checked radio row", async () => {
    const fixture = await openHost();
    await openMenu(fixture);
    const checked = [
      ...document.querySelectorAll(
        '[role="menuitemradio"][aria-checked="true"]',
      ),
    ].map((row) => row.textContent?.trim());
    expect(checked).toEqual([expect.stringContaining("Ana Ruiz")]);
  });
});
