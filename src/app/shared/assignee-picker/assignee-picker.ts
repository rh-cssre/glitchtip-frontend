import {
  ChangeDetectionStrategy,
  Component,
  Directive,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from "@angular/core";
import { MatMenu, MatMenuModule } from "@angular/material/menu";
import { MatIconModule } from "@angular/material/icon";
import { MatDividerModule } from "@angular/material/divider";
import { IssueActor } from "src/app/issues/interfaces";
import {
  AssigneeChoice,
  AssigneeOption,
  AssigneeOptionsService,
  assigneeList,
  isCurrentAssignee,
  matchesAssignee,
} from "./assignee-options.service";
import { AssigneeOptionComponent } from "./assignee-option";

/** The menu focuses its panel once open; take focus back for typing. */
@Directive({ selector: "input[gtFocusOnOpen]" })
export class FocusOnOpenDirective {
  constructor() {
    const el = inject<ElementRef<HTMLInputElement>>(ElementRef);
    afterNextRender(() => setTimeout(() => el.nativeElement.focus()));
  }
}

/** Assignee menu; open it with `[matMenuTriggerFor]="picker.menu()"`. */
@Component({
  selector: "gt-assignee-picker",
  exportAs: "gtAssigneePicker",
  imports: [
    MatMenuModule,
    MatIconModule,
    MatDividerModule,
    FocusOnOpenDirective,
    AssigneeOptionComponent,
  ],
  templateUrl: "./assignee-picker.html",
  styleUrl: "./assignee-picker.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AssigneePickerComponent {
  private options = inject(AssigneeOptionsService);

  /** The issue's current assignee; checked in the list. Null when several issues are selected. */
  readonly current = input<IssueActor | null | undefined>(null);
  /** Hide "Unassign" when there is nothing to clear. */
  readonly showUnassign = input(true);
  /** Which way the menu extends from its trigger. */
  readonly xPosition = input<"before" | "after">("before");
  readonly picked = output<AssigneeChoice>();

  readonly menu = viewChild.required(MatMenu);

  readonly query = signal("");
  readonly loading = this.options.loading;
  readonly failed = this.options.failed;
  readonly me = this.options.me;
  readonly list = computed(() =>
    assigneeList(
      this.options.teams(),
      this.options.members().filter((m) => !m.isMe),
      this.query(),
      (option) => this.isCurrent(option),
    ),
  );
  readonly groups = computed(() => [
    { label: $localize`Teams`, options: this.list().teams },
    { label: $localize`Members`, options: this.list().members },
  ]);
  readonly showMe = computed(() => {
    const me = this.me();
    return !!me && matchesAssignee(me, this.query());
  });
  // What Enter picks: option rows only, so an Enter before the list loads can't unassign.
  private readonly firstMatch = computed(
    () =>
      (this.showMe() ? this.me() : null) ??
      this.list().teams[0] ??
      this.list().members[0] ??
      null,
  );
  readonly noMatches = computed(
    () => !this.loading() && !this.showMe() && !this.list().total,
  );
  readonly moreNote = computed(() => {
    const { shown, total } = this.list();
    return shown < total
      ? $localize`Showing ${shown} of ${total}. Type to narrow.`
      : null;
  });

  isCurrent(option: AssigneeOption) {
    return isCurrentAssignee(option, this.current());
  }

  pick(option: AssigneeOption | null) {
    this.picked.emit(
      option
        ? { value: option.value, actor: option.actor }
        : { value: null, actor: null },
    );
  }

  loadOptions() {
    this.options.load();
  }

  onMenuClosed() {
    this.query.set("");
  }

  /** Keep typing out of the menu's type-ahead; Enter picks the first match. */
  onFilterKeydown(event: KeyboardEvent) {
    // The menu handles these: close, move into the list, close on Tab
    if (event.key === "ArrowDown") {
      // Start from the top; the menu keeps its last active row across opens.
      this.menu().resetActiveItem();
      return;
    }
    if (["Escape", "Tab"].includes(event.key)) return;
    event.stopPropagation();
    if (event.key === "Enter") {
      // Otherwise the same Enter re-clicks the trigger once focus returns to it.
      event.preventDefault();
      const first = this.firstMatch();
      if (!first) return;
      this.pick(first);
      this.menu().closed.emit("click");
    }
  }
}
