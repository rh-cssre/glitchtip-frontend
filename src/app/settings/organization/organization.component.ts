import {
  Component,
  OnDestroy,
  OnInit,
  inject,
  ChangeDetectionStrategy,
} from "@angular/core";
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from "@angular/forms";
import { tap, take } from "rxjs/operators";
import { OrganizationDetailService } from "../../api/organizations/organization-detail.service";
import { LoadingButtonComponent } from "../../shared/loading-button/loading-button.component";
import { MatDialog } from "@angular/material/dialog";
import { MatInputModule } from "@angular/material/input";
import { MatFormFieldModule } from "@angular/material/form-field";
import { OrganizationsService } from "src/app/api/organizations.service";
import { toObservable } from "@angular/core/rxjs-interop";
import { ConfirmDialogComponent } from "src/app/shared/confirm-dialog/confirm-dialog.component";
import { TopAppBar } from "src/app/shared/top-app-bar/top-app-bar";
import { SettingsSectionComponent } from "src/app/shared/settings-section/settings-section.component";
import { FormErrorComponent } from "src/app/shared/forms/form-error/form-error.component";
import { PanelComponent } from "src/app/shared/panel/panel.component";
import { PageHeaderComponent } from "src/app/shared/detail/page-header/page-header.component";
import { mapFormErrors } from "src/app/shared/forms/form.utils";
import { OrganizationImportService } from "./organization-import.service";

@Component({
  selector: "gt-organization",
  templateUrl: "./organization.component.html",
  changeDetection: ChangeDetectionStrategy.Eager,
  providers: [OrganizationImportService],
  imports: [
    PanelComponent,
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    LoadingButtonComponent,
    TopAppBar,
    SettingsSectionComponent,
    FormErrorComponent,
    PageHeaderComponent,
  ],
})
export class OrganizationComponent implements OnDestroy, OnInit {
  private organizationsService = inject(OrganizationsService);
  private organizationDetailService = inject(OrganizationDetailService);
  private dialog = inject(MatDialog);
  readonly importService = inject(OrganizationImportService);

  activeOrganizationDetail = this.organizationsService.activeOrganization;
  initialLoad$ = toObservable(this.organizationDetailService.initialLoad);
  activeOrganizationDetail$ = toObservable(this.activeOrganizationDetail);
  loading = this.organizationDetailService.loading;
  errors = this.organizationDetailService.errors;
  form = new FormGroup({
    name: new FormControl(""),
  });
  canWriteOrg = this.organizationsService.canWriteOrg;
  canAdminOrg = this.organizationsService.canAdminOrg;
  importForm = new FormGroup({
    url: new FormControl("", {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(/^https:\/\/\S+$/)],
    }),
    authToken: new FormControl("", {
      nonNullable: true,
      validators: [Validators.required],
    }),
  });

  ngOnInit() {
    // Ignore first load, on subsequent inits refresh org data
    this.initialLoad$
      .pipe(
        take(1),
        tap((initialLoad) => {
          if (initialLoad) {
            // this.organizationsService.retrieveOrganizations().toPromise();
            this.organizationsService.refreshActiveOrganization();
          }
        }),
      )
      .toPromise();
    this.activeOrganizationDetail$.subscribe((data) => {
      this.organizationDetailService.resetLoadingState();
      if (data) {
        this.form.patchValue({ name: data.name });
      }
    });
  }

  async updateOrganization() {
    await this.organizationDetailService.updateOrganization(
      this.form.value.name!,
    );
    if (this.errors().updateOrganization) {
      mapFormErrors({ name: [this.errors().updateOrganization] }, this.form);
    }
  }

  async importOrganization(organizationSlug: string) {
    if (this.importForm.invalid || !this.canAdminOrg()) {
      this.importForm.markAllAsTouched();
      return;
    }

    const imported = await this.importService.importOrganization({
      url: this.importForm.controls.url.value.trim(),
      authToken: this.importForm.controls.authToken.value,
      organizationSlug,
    });
    if (imported) {
      this.importForm.controls.authToken.reset();
    }
  }

  removeOrganization(slug: string, name: string) {
    const org = this.activeOrganizationDetail();
    const projects = org?.projects.length ?? 0;
    const teams = org?.teams.length ?? 0;
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: $localize`Delete ${name}:name:?`,
        message: $localize`Its projects, teams and events are deleted too. This cannot be undone.`,
        details: $localize`Projects ${projects}:projects: · Teams ${teams}:teams:`,
        confirmText: $localize`Delete`,
        matchTarget: slug,
      },
    });

    dialogRef.afterClosed().subscribe((confirmed) => {
      if (confirmed) {
        this.organizationDetailService.deleteOrganization(slug, name);
      }
    });
  }

  ngOnDestroy(): void {
    this.organizationDetailService.resetLoadingState();
  }
}
