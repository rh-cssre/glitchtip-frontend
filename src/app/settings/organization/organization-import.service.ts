import { Injectable, inject, signal } from "@angular/core";
import { MatSnackBar } from "@angular/material/snack-bar";
import { OrganizationsService } from "src/app/api/organizations.service";
import { ProjectsService } from "src/app/projects/projects.service";
import { client } from "src/app/shared/api/api";
import { apiErrorMessage } from "src/app/shared/api/api-errors";

export interface OrganizationImportInput {
  url: string;
  authToken: string;
  organizationSlug: string;
}

@Injectable()
export class OrganizationImportService {
  private organizationsService = inject(OrganizationsService);
  private projectsService = inject(ProjectsService);
  private snackBar = inject(MatSnackBar);

  readonly loading = signal(false);
  readonly error = signal("");

  async importOrganization(input: OrganizationImportInput): Promise<boolean> {
    this.loading.set(true);
    this.error.set("");

    try {
      const { error, response } = await client.POST("/api/0/import/", {
        body: input,
      });

      if (response.ok) {
        this.organizationsService.refreshActiveOrganization();
        this.projectsService.retrieveProjects();
        this.snackBar.open($localize`Organization import completed.`);
        return true;
      }

      const message =
        response.status === 403
          ? $localize`Only organization administrators can import data.`
          : apiErrorMessage(
              error,
              response,
              $localize`Couldn't import. Check the address and token, then try again.`,
            );
      this.error.set(message);
      return false;
    } catch {
      this.error.set(
        $localize`The organization could not be imported. Please try again.`,
      );
      return false;
    } finally {
      this.loading.set(false);
    }
  }
}
