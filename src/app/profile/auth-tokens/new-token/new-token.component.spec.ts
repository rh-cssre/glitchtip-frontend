// Type-only: declares the $localize global for the spec program.
import type {} from "@angular/localize/init";
import { beforeEach, describe, it, expect, vi } from "vitest";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { NewTokenComponent } from "./new-token.component";
import { client } from "src/app/shared/api/api";

const FULL_TOKEN = "a".repeat(56) + "1b2c3d4e";

function stubPost(status: number, body: unknown) {
  const ok = status < 300;
  return vi.spyOn(client, "POST").mockResolvedValue({
    data: ok ? body : undefined,
    error: ok ? undefined : body,
    response: new Response(null, { status }),
  } as unknown as Awaited<ReturnType<typeof client.POST>>);
}

describe("NewTokenComponent", () => {
  let fixture: ComponentFixture<NewTokenComponent>;
  let component: NewTokenComponent;

  beforeEach(async () => {
    vi.restoreAllMocks();
    await TestBed.configureTestingModule({
      imports: [NewTokenComponent],
      providers: [provideRouter([])],
    }).compileComponents();
    fixture = TestBed.createComponent(NewTokenComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    component.label.setValue("CI");
    component.scopes.at(0).setValue(true);
  });

  function shownTokenInput(): HTMLInputElement | null {
    return fixture.nativeElement.querySelector("gt-copy-input input");
  }

  it("shows the full token once created, in place of the form", async () => {
    stubPost(201, {
      id: 1,
      label: "CI",
      scopes: ["project:read"],
      token: FULL_TOKEN,
      created: "2026-12-02T00:00:00Z",
    });

    await component.onSubmit();
    fixture.detectChanges();

    expect(shownTokenInput()?.value).toBe(FULL_TOKEN);
    expect(fixture.nativeElement.querySelector("form")).toBeNull();
  });

  it("keeps the form when create fails", async () => {
    stubPost(422, { detail: [{ msg: "Label is required" }] });

    await component.onSubmit();
    fixture.detectChanges();

    expect(shownTokenInput()).toBeNull();
    expect(fixture.nativeElement.querySelector("form")).not.toBeNull();
    expect(component.label.errors?.serverError).toEqual(["Label is required"]);
  });
});
