// Type-only: declares the $localize global for the spec program. The runtime
// polyfill is already loaded by the test builder.
import type {} from "@angular/localize/init";
import { describe, expect, it, vi } from "vitest";
import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { Router, provideRouter } from "@angular/router";
import { MatDialog } from "@angular/material/dialog";
import { of } from "rxjs";
import { IssuesPage } from "./issues-page";
import { IssuesService } from "../issues.service";
import { EnvironmentsService } from "src/app/api/environments.service";
import { OrganizationsService } from "src/app/api/organizations.service";
import { SettingsService } from "src/app/api/settings.service";

function setup(query?: string) {
  const issues = {
    paginator: signal(undefined),
    loading: signal(false),
    initialLoad: signal(false),
    initialLoadComplete: signal(true),
    issuesWithSelected: signal([]),
    areAllSelected: signal(false),
    statsPeriod: signal("24h"),
    statsChartDataFrame: signal(undefined),
    issueStatsLoading: signal(false),
    thereAreSelectedIssues: signal(true),
    allResultsSelected: signal(true),
    numberOfSelectedIssues: signal(25),
    updateParams: vi.fn(),
    bulkUpdateStatus: vi.fn(),
    bulkDeleteIssues: vi.fn(),
    assign: vi.fn(),
  };
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      {
        provide: EnvironmentsService,
        useValue: {
          environmentNames: signal([]),
          projectSlug: signal(null),
          hasValue: () => false,
          reload: vi.fn(),
        },
      },
      {
        provide: OrganizationsService,
        useValue: {
          activeOrganizationProjects: signal([]),
          activeOrganization: signal(undefined),
        },
      },
      { provide: SettingsService, useValue: { serverTimeZone: signal("UTC") } },
      {
        provide: MatDialog,
        useValue: { open: () => ({ afterClosed: () => of(true) }) },
      },
    ],
  });
  TestBed.overrideComponent(IssuesPage, {
    set: {
      template: "",
      providers: [{ provide: IssuesService, useValue: issues }],
    },
  });
  const fixture = TestBed.createComponent(IssuesPage);
  fixture.componentRef.setInput("org-slug", "acme");
  if (query !== undefined) fixture.componentRef.setInput("query", query);
  fixture.detectChanges();
  return { page: fixture.componentInstance, issues };
}

describe("IssuesPage bulk actions with every result selected", () => {
  it.each([
    ["the default view, like the list", undefined, "is:unresolved"],
    [
      "a search, as typed",
      "is:resolved level:error",
      "is:resolved level:error",
    ],
  ])("send the list's query on %s", (_, query, expected) => {
    const { page, issues } = setup(query);
    page.updateStatus("resolved");
    page.deleteSelectedIssues();
    page.assignSelected({ value: null, actor: null });
    expect(issues.updateParams).toHaveBeenCalledWith(
      expect.objectContaining({ query: expected }),
    );
    expect(issues.bulkUpdateStatus.mock.calls[0][3]).toBe(expected);
    expect(issues.bulkDeleteIssues.mock.calls[0][2]).toBe(expected);
    expect(issues.assign.mock.calls[0][2].query).toBe(expected);
  });
});

describe("IssuesPage assignee filter", () => {
  it("keeps text typed in the search but not yet submitted", () => {
    const { page } = setup("is:unresolved");
    const navigate = vi
      .spyOn(TestBed.inject(Router), "navigate")
      .mockResolvedValue(true);
    page.form.patchValue({ query: "is:unresolved timeout" });
    page.filterByAssignee("me");
    expect(navigate).toHaveBeenCalledWith(
      [],
      expect.objectContaining({
        queryParams: {
          query: "is:unresolved assigned:me timeout",
          cursor: null,
        },
      }),
    );
  });
});
