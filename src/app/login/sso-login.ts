import { ChangeDetectionStrategy, Component, inject } from "@angular/core";
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from "@angular/forms";
import { Router, RouterLink } from "@angular/router";
import { MatFormFieldModule } from "@angular/material/form-field";
import { MatInputModule } from "@angular/material/input";
import { AuthBrandComponent } from "../shared/auth-brand/auth-brand.component";
import { Autofocus } from "../shared/autofocus";
import { LoadingButtonComponent } from "../shared/loading-button/loading-button.component";
import { PanelComponent } from "../shared/panel/panel.component";

/** Organizations aren't listed publicly, so the user names their own. */
@Component({
  selector: "gt-sso-login",
  templateUrl: "./sso-login.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatFormFieldModule,
    MatInputModule,
    AuthBrandComponent,
    Autofocus,
    LoadingButtonComponent,
    PanelComponent,
  ],
})
export class SsoLogin {
  #router = inject(Router);

  form = new FormGroup({
    orgSlug: new FormControl("", {
      nonNullable: true,
      validators: [Validators.required],
    }),
  });

  onSubmit() {
    // Slugs are case-sensitive, so only whitespace is trimmed.
    const slug = this.form.controls.orgSlug.value.trim();
    if (!slug) {
      this.form.controls.orgSlug.setErrors({ required: true });
      this.form.controls.orgSlug.markAsTouched();
      return;
    }
    this.#router.navigate(["/login", slug]);
  }
}
