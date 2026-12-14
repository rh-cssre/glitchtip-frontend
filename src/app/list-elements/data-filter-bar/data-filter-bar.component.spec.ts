import { TestBed } from "@angular/core/testing";
import { FormControl, FormGroup } from "@angular/forms";
import { describe, expect, it } from "vitest";
import { DataFilterBarComponent } from "./data-filter-bar.component";

describe("DataFilterBarComponent", () => {
  it("toggles a syntax chip without splitting a quoted value", () => {
    const bar = TestBed.createComponent(
      DataFilterBarComponent,
    ).componentInstance;
    const query = new FormControl('browser:"X Y" timeout');
    bar.searchForm = new FormGroup({ query });

    bar.toggleSearchToken("assigned:me", true);
    expect(query.value).toBe('browser:"X Y" assigned:me timeout');
    expect(bar.isTokenActive("assigned:me")).toBe(true);

    bar.toggleSearchToken("assigned:me", true);
    expect(query.value).toBe('browser:"X Y" timeout');
  });
});
