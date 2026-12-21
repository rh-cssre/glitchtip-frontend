import { Component, inject, ChangeDetectionStrategy } from "@angular/core";
import {
  MAT_DIALOG_DATA,
  MatDialogModule,
  MatDialogRef,
} from "@angular/material/dialog";
import { MatButtonModule } from "@angular/material/button";
import { MatFormFieldModule } from "@angular/material/form-field";
import { MatInputModule } from "@angular/material/input";
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
} from "@angular/forms";

export interface ConfirmDialogData {
  title: string;
  message: string;
  confirmText: string;
  cancelText?: string;
  /** Styles the confirm button as outlined warn. Defaults to true. */
  destructive?: boolean;
  /** Confirm stays disabled until the user types this exactly. */
  matchTarget?: string;
  /** Short summary shown under the message, e.g. "Projects 6 · Teams 2". */
  details?: string;
}

function matchValidator(target: string): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null =>
    control.value.trim() === target ? null : { mismatch: true };
}

@Component({
  selector: "gt-confirm-dialog",
  templateUrl: "./confirm-dialog.component.html",
  styleUrls: ["./confirm-dialog.component.scss"],
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [MatButtonModule, MatDialogModule, MatFormFieldModule, MatInputModule, ReactiveFormsModule],
})
export class ConfirmDialogComponent {
  readonly dialogRef = inject(MatDialogRef<ConfirmDialogComponent>);
  readonly data = inject<ConfirmDialogData>(MAT_DIALOG_DATA);
  defaultCancelText = $localize`Cancel`;

  readonly destructive = this.data.destructive ?? true;
  readonly matchTarget = this.data.matchTarget;

  form = new FormGroup({
    typedConfirmation: new FormControl("", {
      nonNullable: true,
      validators: this.matchTarget ? [matchValidator(this.matchTarget)] : [],
    }),
  });

  respond(response: boolean): void {
    if (response && this.form.invalid) {
      return;
    }
    this.dialogRef.close(response);
  }
}
