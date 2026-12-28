import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from "@angular/forms";
import { Router, RouterLink } from "@angular/router";
import { MatButtonModule } from "@angular/material/button";
import { MatDialog } from "@angular/material/dialog";
import { MatFormFieldModule } from "@angular/material/form-field";
import { MatInputModule } from "@angular/material/input";
import { MatRadioModule } from "@angular/material/radio";
import { OrganizationsService } from "src/app/api/organizations.service";
import { ConfirmDialogComponent } from "src/app/shared/confirm-dialog/confirm-dialog.component";
import { CopyInputComponent } from "src/app/shared/copy-input/copy-input.component";
import { BackLinkComponent } from "src/app/shared/detail/back-link/back-link.component";
import { PageHeaderComponent } from "src/app/shared/detail/page-header/page-header.component";
import { EmptyStateComponent } from "src/app/shared/empty-state/empty-state.component";
import { FormErrorComponent } from "src/app/shared/forms/form-error/form-error.component";
import { LoadingButtonComponent } from "src/app/shared/loading-button/loading-button.component";
import { PanelComponent } from "src/app/shared/panel/panel.component";
import { SettingsSectionComponent } from "src/app/shared/settings-section/settings-section.component";
import { TopAppBar } from "src/app/shared/top-app-bar/top-app-bar";
import { SSO_ICON } from "./sso-icon";
import { SsoService } from "./sso.service";

type ProviderChoice = "google" | "openid_connect";

/** New provider (no id) and Edit provider (an id from the route). */
@Component({
  selector: "gt-sso-provider-form",
  templateUrl: "./sso-provider-form.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatRadioModule,
    TopAppBar,
    BackLinkComponent,
    PageHeaderComponent,
    PanelComponent,
    SettingsSectionComponent,
    EmptyStateComponent,
    FormErrorComponent,
    LoadingButtonComponent,
    CopyInputComponent,
  ],
})
export class SsoProviderFormComponent {
  #ssoService = inject(SsoService);
  #orgService = inject(OrganizationsService);
  #router = inject(Router);
  #dialog = inject(MatDialog);

  orgSlug = input.required<string>({ alias: "org-slug" });
  providerId = input<string>(undefined, { alias: "provider-id" });

  icon = SSO_ICON;
  canWriteOrg = this.#orgService.canWriteOrg;
  isEdit = computed(() => !!this.providerId());
  loaded = this.#ssoService.loaded;
  provider = computed(() =>
    this.#ssoService
      .providers()
      .find((provider) => String(provider.id) === this.providerId()),
  );
  notFound = computed(() => this.isEdit() && this.loaded() && !this.provider());
  /** A preconfigured brand's issuer is fixed by the server. */
  isGoogle = computed(() =>
    this.isEdit()
      ? this.provider()?.brand === "google"
      : this.providerChoice() === "google",
  );

  form = new FormGroup({
    provider: new FormControl<ProviderChoice>("google", { nonNullable: true }),
    name: new FormControl("", {
      nonNullable: true,
      validators: [Validators.required],
    }),
    serverUrl: new FormControl("", { nonNullable: true }),
    clientID: new FormControl("", {
      nonNullable: true,
      validators: [Validators.required],
    }),
    clientSecret: new FormControl("", { nonNullable: true }),
  });
  providerChoice = toSignal(this.form.controls.provider.valueChanges, {
    initialValue: this.form.controls.provider.value,
  });

  saving = signal(false);
  error = signal<string | null>(null);
  planLimited = signal(false);
  deleting = signal(false);
  deleteError = signal<string | null>(null);

  constructor() {
    effect(() => {
      this.#ssoService.setOrganization(
        this.canWriteOrg() ? this.orgSlug() : null,
      );
    });
    // Fill the form once per provider, so a reload after save keeps edits.
    let filledId: number | null | undefined;
    effect(() => {
      const provider = this.provider();
      if (provider && provider.id !== filledId) {
        filledId = provider.id;
        untracked(() =>
          this.form.patchValue({
            name: provider.name,
            serverUrl: provider.serverUrl ?? "",
            clientID: provider.clientID,
            clientSecret: "",
          }),
        );
      }
    });
    effect(() => {
      const { serverUrl, clientSecret } = this.form.controls;
      serverUrl.setValidators(this.isGoogle() ? [] : [Validators.required]);
      clientSecret.setValidators(this.isEdit() ? [] : [Validators.required]);
      serverUrl.updateValueAndValidity();
      clientSecret.updateValueAndValidity();
    });
  }

  async onSubmit() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    const serverUrl = this.isGoogle() ? null : value.serverUrl.trim();
    this.saving.set(true);
    this.error.set(null);
    this.planLimited.set(false);
    const provider = this.provider();
    if (provider?.id) {
      const error = await this.#ssoService.update(provider.id, {
        name: value.name,
        clientID: value.clientID,
        serverUrl,
        clientSecret: value.clientSecret || null,
      });
      this.saving.set(false);
      if (error) {
        this.error.set(error);
      } else {
        this.form.controls.clientSecret.reset("");
      }
      return;
    }
    const result = await this.#ssoService.create({
      provider: value.provider,
      name: value.name,
      clientID: value.clientID,
      clientSecret: value.clientSecret,
      serverUrl,
    });
    this.saving.set(false);
    if ("error" in result) {
      this.error.set(result.error.message);
      this.planLimited.set(result.error.planLimited);
      return;
    }
    // The edit page shows the callback URL to register at the provider.
    this.#router.navigate(
      ["/", this.orgSlug(), "settings", "sso", result.provider.id],
      { replaceUrl: true },
    );
  }

  remove() {
    const provider = this.provider();
    if (!provider?.id) {
      return;
    }
    this.#dialog
      .open(ConfirmDialogComponent, {
        data: {
          title: $localize`Delete ${provider.name}:name:?`,
          message: $localize`People who signed in with it keep their accounts but can no longer sign in this way. This cannot be undone.`,
          confirmText: $localize`Delete`,
        },
      })
      .afterClosed()
      .subscribe(async (confirmed) => {
        if (!confirmed) return;
        this.deleting.set(true);
        this.deleteError.set(null);
        const error = await this.#ssoService.delete(provider.id!);
        this.deleting.set(false);
        if (error) {
          this.deleteError.set(error);
          return;
        }
        this.#router.navigate(["/", this.orgSlug(), "settings", "sso"]);
      });
  }
}
