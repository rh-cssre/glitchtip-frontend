import "@angular/localize/init";

import { TestBed } from "@angular/core/testing";
import { MatSnackBar } from "@angular/material/snack-bar";
import { afterEach, describe, expect, it, vi } from "vitest";
import { OrganizationsService } from "src/app/api/organizations.service";
import { ProjectsService } from "src/app/projects/projects.service";
import { client } from "src/app/shared/api/api";
import { OrganizationImportService } from "./organization-import.service";

describe("OrganizationImportService", () => {
  const snackBar = { open: vi.fn() };
  const organizationsService = { refreshActiveOrganization: vi.fn() };
  const projectsService = { retrieveProjects: vi.fn() };

  const createService = () => {
    TestBed.configureTestingModule({
      providers: [
        OrganizationImportService,
        { provide: MatSnackBar, useValue: snackBar },
        { provide: OrganizationsService, useValue: organizationsService },
        { provide: ProjectsService, useValue: projectsService },
      ],
    });
    return TestBed.inject(OrganizationImportService);
  };

  afterEach(() => {
    TestBed.resetTestingModule();
    vi.restoreAllMocks();
    vi.clearAllMocks();
  });

  it("submits the source credentials and refreshes organization data", async () => {
    const post = vi.spyOn(client, "POST").mockResolvedValue({
      response: new Response(null, { status: 200 }),
    } as any);
    const service = createService();
    const input = {
      url: "https://source.example.com",
      authToken: "token",
      organizationSlug: "target-org",
    };

    await expect(service.importOrganization(input)).resolves.toBe(true);

    expect(post).toHaveBeenCalledWith("/api/0/import/", { body: input });
    expect(
      organizationsService.refreshActiveOrganization,
    ).toHaveBeenCalledOnce();
    expect(projectsService.retrieveProjects).toHaveBeenCalledOnce();
    expect(snackBar.open).toHaveBeenCalledWith(
      "Organization import completed.",
    );
    expect(service.loading()).toBe(false);
    expect(service.error()).toBe("");
  });

  it("shows the backend error and leaves cached data unchanged", async () => {
    vi.spyOn(client, "POST").mockResolvedValue({
      error: { detail: "Bad auth token" },
      response: new Response(null, { status: 400 }),
    } as any);
    const service = createService();

    await expect(
      service.importOrganization({
        url: "https://source.example.com",
        authToken: "bad-token",
        organizationSlug: "target-org",
      }),
    ).resolves.toBe(false);

    expect(service.error()).toBe("Bad auth token");
    expect(service.loading()).toBe(false);
    expect(
      organizationsService.refreshActiveOrganization,
    ).not.toHaveBeenCalled();
    expect(projectsService.retrieveProjects).not.toHaveBeenCalled();
  });

  it("falls back to a plain message when the source isn't GlitchTip", async () => {
    vi.spyOn(client, "POST").mockResolvedValue({
      error: "Internal Server Error",
      response: new Response(null, { status: 500 }),
    } as any);
    const service = createService();

    await expect(
      service.importOrganization({
        url: "https://example.com",
        authToken: "token",
        organizationSlug: "target-org",
      }),
    ).resolves.toBe(false);

    expect(service.error()).toBe(
      "Couldn't import. Check the address and token, then try again.",
    );
  });

  it("explains that administrator access is required", async () => {
    vi.spyOn(client, "POST").mockResolvedValue({
      response: new Response(null, { status: 403 }),
    } as any);
    const service = createService();

    await expect(
      service.importOrganization({
        url: "https://source.example.com",
        authToken: "token",
        organizationSlug: "target-org",
      }),
    ).resolves.toBe(false);

    expect(service.error()).toBe(
      "Only organization administrators can import data.",
    );
  });

  it("turns network failures into a retryable error", async () => {
    vi.spyOn(client, "POST").mockRejectedValue(
      new TypeError("Failed to fetch"),
    );
    const service = createService();

    await expect(
      service.importOrganization({
        url: "https://source.example.com",
        authToken: "token",
        organizationSlug: "target-org",
      }),
    ).resolves.toBe(false);

    expect(service.error()).toBe(
      "The organization could not be imported. Please try again.",
    );
    expect(service.loading()).toBe(false);
  });
});
