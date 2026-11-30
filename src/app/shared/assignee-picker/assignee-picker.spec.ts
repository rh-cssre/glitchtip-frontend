import type {} from "@angular/localize/init";
import { describe, expect, it, vi } from "vitest";
import { Component, signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { MatMenuModule } from "@angular/material/menu";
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
          load: vi.fn(),
        },
      },
    ],
  };
}

function setup() {
  TestBed.configureTestingModule(provideOptions());
  return TestBed.createComponent(AssigneePickerComponent).componentInstance;
}

@Component({
  imports: [MatMenuModule, AssigneePickerComponent],
  template: `
    <button type="button" [matMenuTriggerFor]="picker.menu()">Assignee</button>
    <gt-assignee-picker #picker="gtAssigneePicker" [current]="current" />
  `,
})
class PickerHost {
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
  const input = document.querySelector<HTMLInputElement>(".filter__input")!;
  input.focus();
  return input;
}

// The menu's key manager reads keyCode, which jsdom leaves at 0.
function keydown(target: EventTarget, key: string, keyCode: number) {
  const event = new KeyboardEvent("keydown", { key, bubbles: true });
  Object.defineProperty(event, "keyCode", { get: () => keyCode });
  target.dispatchEvent(event);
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

  it("says so when nothing matches", () => {
    const picker = setup();
    picker.query.set("nobody");
    expect(picker.noMatches()).toBe(true);
  });

  it("emits null to unassign", () => {
    const picker = setup();
    let picked: unknown;
    picker.picked.subscribe((choice) => (picked = choice));
    picker.pick(null);
    expect(picked).toEqual({ value: null, actor: null });
  });

  it("keeps typing out of the menu but lets Tab close it", () => {
    const picker = setup();
    const key = (k: string) => {
      const event = new KeyboardEvent("keydown", { key: k });
      const stop = vi.spyOn(event, "stopPropagation");
      picker.onFilterKeydown(event);
      return stop;
    };
    expect(key("a")).toHaveBeenCalled();
    expect(key("Tab")).not.toHaveBeenCalled();
  });

  it("starts loading people when opened", () => {
    const picker = setup();
    picker.loadOptions();
    expect(TestBed.inject(AssigneeOptionsService).load).toHaveBeenCalled();
  });

  it("moves ArrowDown from the filter to the first row on every open", async () => {
    TestBed.configureTestingModule(provideOptions());
    const fixture = TestBed.createComponent(PickerHost);
    await fixture.whenStable();
    for (let open = 0; open < 2; open++) {
      const input = await openMenu(fixture);
      keydown(input, "ArrowDown", 40);
      await fixture.whenStable();
      expect(focusedRow()).toContain("Assign to me");
      keydown(document.activeElement!, "Escape", 27);
      await fixture.whenStable();
    }
  });

  it("marks the current assignee as the checked radio row", async () => {
    TestBed.configureTestingModule(provideOptions());
    const fixture = TestBed.createComponent(PickerHost);
    await fixture.whenStable();
    await openMenu(fixture);
    const checked = [
      ...document.querySelectorAll(
        '[role="menuitemradio"][aria-checked="true"]',
      ),
    ].map((row) => row.textContent?.trim());
    expect(checked).toEqual([expect.stringContaining("Ana Ruiz")]);
  });
});
