import {
  Component,
  OnInit,
  Signal,
  ViewChild,
  inject,
  ChangeDetectionStrategy,
  ElementRef,
  effect,
  signal,
  viewChild,
} from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { map } from "rxjs";
import {
  FormGroup,
  FormControl,
  Validators,
  ReactiveFormsModule,
  FormArray,
  FormBuilder,
} from "@angular/forms";
import { MatCheckbox, MatCheckboxModule } from "@angular/material/checkbox";
import { AuthTokensService, AuthTokensState } from "../auth-tokens.service";
import { LoadingButtonComponent } from "../../../shared/loading-button/loading-button.component";
import { MatInputModule } from "@angular/material/input";
import { MatFormFieldModule } from "@angular/material/form-field";
import { RouterLink } from "@angular/router";
import { MatButtonModule } from "@angular/material/button";
import { StatefulComponent } from "src/app/shared/stateful-service/signal-state.component";
import { mapFormErrors } from "src/app/shared/forms/form.utils";
import { SettingsSectionComponent } from "src/app/shared/settings-section/settings-section.component";
import { PageHeaderComponent } from "src/app/shared/detail/page-header/page-header.component";
import { FormErrorComponent } from "src/app/shared/forms/form-error/form-error.component";
import { PanelComponent } from "src/app/shared/panel/panel.component";
import { CopyInputComponent } from "src/app/shared/copy-input/copy-input.component";
import { components } from "src/app/api/api-schema";
import {
  TOKEN_SCOPES,
  TOKEN_SCOPE_GROUPS,
  TOKEN_SCOPE_LEVELS,
} from "../token-scopes";

type APIToken = components["schemas"]["APITokenSchema"];

@Component({
  selector: "gt-new-token",
  templateUrl: "./new-token.component.html",
  styleUrls: ["./new-token.component.scss"],
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [
    PageHeaderComponent,
    FormErrorComponent,
    SettingsSectionComponent,
    PanelComponent,
    MatButtonModule,
    RouterLink,
    MatFormFieldModule,
    ReactiveFormsModule,
    MatInputModule,
    MatCheckboxModule,
    LoadingButtonComponent,
    CopyInputComponent,
  ],
})
export class NewTokenComponent
  extends StatefulComponent<AuthTokensState, AuthTokensService>
  implements OnInit
{
  protected service: AuthTokensService;
  private fb = inject(FormBuilder);

  @ViewChild("selectAllCheckbox") selectAllCheckbox?: MatCheckbox;

  createLoading = this.service.createLoading;
  createErrorForm = this.service.createErrorForm;
  /** The only time the full token is shown; the list masks it. */
  readonly createdToken = signal<APIToken | null>(null);
  private readonly createdPanel = viewChild("createdPanel", {
    read: ElementRef,
  });

  form: FormGroup;
  scopeOptions = TOKEN_SCOPES;
  scopeGroups = TOKEN_SCOPE_GROUPS;
  scopeLevels = TOKEN_SCOPE_LEVELS;
  /** Rebuilt when the scopes' status changes, not on every check. */
  scopesErrors: Signal<string[]>;

  get scopes() {
    return this.form.controls.scopes as FormArray;
  }

  get label() {
    return this.form.controls.label as FormControl;
  }

  constructor() {
    const service = inject(AuthTokensService);

    super(service);
    this.service = service;

    this.form = this.fb.group({
      label: new FormControl("", [
        Validators.required,
        Validators.maxLength(255),
      ]),
      scopes: new FormArray([]),
    });

    /* Set scopeOptions to scopes FormArray **/
    this.scopeOptions.forEach(() => this.scopes.push(new FormControl(false)));

    this.scopesErrors = toSignal(
      this.scopes.statusChanges.pipe(
        map(() => {
          const errors = this.scopes.errors;
          return [
            errors?.selectOne ? $localize`Select at least one scope` : null,
            errors?.serverError as string | undefined,
          ].filter((error): error is string => !!error);
        }),
      ),
      { initialValue: [] },
    );

    // The submit button is gone once the form is swapped out, so focus moves
    // to what replaced it.
    effect(() => this.createdPanel()?.nativeElement.focus());
  }

  ngOnInit(): void {
    this.scopes.valueChanges.subscribe((values: boolean[]) => {
      if (this.selectAllCheckbox) {
        this.selectAllCheckbox.checked = values.every(
          (value) => value === true,
        );
        this.selectAllCheckbox.indeterminate =
          !this.selectAllCheckbox.checked &&
          values.filter((value) => value === true).length > 0;
      }
    });
  }

  bulkModifyScopes() {
    if (this.scopes.value.every((value: boolean) => value === false)) {
      this.scopes.setValue(Array.from(this.scopeOptions, () => true));
    } else {
      this.scopes.setValue(Array.from(this.scopeOptions, () => false));
    }
  }

  validateScopes() {
    // Drops a stale server error, which would otherwise block resubmitting.
    this.scopes.updateValueAndValidity();
    /* Check to see if at least one scope is selected before submitting **/
    const valueSelected = this.scopes.value.find(
      (value: boolean) => value === true,
    );
    if (!valueSelected) {
      this.scopes.setErrors({
        selectOne: true,
      });
    }
  }

  async onSubmit() {
    this.validateScopes();

    if (this.form.valid) {
      const label = this.label.value;
      const selectedScopes = this.form.value.scopes
        .map((checked: boolean, index: number) =>
          checked ? this.scopeOptions[index] : null,
        )
        .filter((selected: string) => selected !== null);
      const created = await this.service.createAuthToken(label, selectedScopes);
      if (created) {
        this.createdToken.set(created);
        return;
      }
      mapFormErrors(this.service.createErrorFields(), this.form);
    }
  }
}
