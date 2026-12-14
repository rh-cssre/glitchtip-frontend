import {
  Component,
  computed,
  effect,
  inject,
  input,
  ChangeDetectionStrategy,
} from "@angular/core";
import { CommentsService } from "./comments.service";
import { UserService } from "src/app/api/user/user.service";
import { MarkdownComponent, provideMarkdown } from "ngx-markdown";
import { MatIconModule } from "@angular/material/icon";
import { MatButtonModule } from "@angular/material/button";
import { MatTooltipModule } from "@angular/material/tooltip";
import { CommentFormComponent } from "./comment-form/comment-form.component";
import { MatProgressSpinnerModule } from "@angular/material/progress-spinner";
import { DatePipe } from "@angular/common";
import { MatDialog } from "@angular/material/dialog";
import { ConfirmDialogComponent } from "src/app/shared/confirm-dialog/confirm-dialog.component";
import { EmptyStateComponent } from "src/app/shared/empty-state/empty-state.component";
import { PanelComponent } from "src/app/shared/panel/panel.component";
import { DaysAgoPipe } from "src/app/shared/days-ago.pipe";

@Component({
  selector: "gt-comments",
  templateUrl: "./comments.component.html",
  styleUrls: ["./comments.component.scss"],
  imports: [
    MatProgressSpinnerModule,
    CommentFormComponent,
    MatTooltipModule,
    MatButtonModule,
    MatIconModule,
    MarkdownComponent,
    DatePipe,
    EmptyStateComponent,
    PanelComponent,
    DaysAgoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.Eager,
  providers: [CommentsService, provideMarkdown()],
})
export class CommentsComponent {
  private userService = inject(UserService);
  private dialog = inject(MatDialog);
  commentsService = inject(CommentsService);

  comments = this.commentsService.commentsWithUIState;
  createCommentLoading = this.commentsService.createCommentLoading;
  commentsListLoading = this.commentsService.commentsListLoading;
  commentUpdateLoading = this.commentsService.commentUpdateLoading;
  user = this.userService.user;
  displayCommentCreation = computed(() => this.comments().length < 50);
  issueID = input.required<string>({ alias: "issue-id" });
  orgSlug = input.required<string>({ alias: "org-slug" });

  constructor() {
    effect(() => {
      this.commentsService.orgSlug.set(this.orgSlug());
      this.commentsService.issueID.set(+this.issueID());
    });
  }

  createOrUpdateComment(data: { text: string; id?: number }) {
    if (data.id) {
      this.commentsService.updateComment(+this.issueID(), data.id, data.text);
    } else {
      this.commentsService.createComment(+this.issueID(), data.text);
    }
  }

  triggerCommentUpdateMode(commentId: number) {
    this.commentsService.triggerCommentUpdateMode(commentId);
  }

  cancelCommentUpdateMode(commentId: number) {
    this.commentsService.cancelCommentUpdateMode(commentId);
  }

  deleteComment(commentId: number) {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: $localize`Delete comment?`,
        message: $localize`Are you sure you want to delete this comment?`,
        confirmText: $localize`Delete`,
      },
    });

    dialogRef.afterClosed().subscribe((confirmed) => {
      if (confirmed) {
        this.commentsService.deleteComment(+this.issueID(), commentId);
      }
    });
  }
}
