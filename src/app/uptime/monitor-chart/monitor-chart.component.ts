import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  input,
} from "@angular/core";
import { DownReason } from "../uptime.interfaces";
import { reasonText } from "../uptime.utils";
import { MatTooltipModule } from "@angular/material/tooltip";
import { components } from "src/app/api/api-schema";
import { DatePipe } from "@angular/common";
type MonitorCheck = components["schemas"]["MonitorCheckSchema"];

@Component({
  selector: "gt-monitor-chart",
  templateUrl: "./monitor-chart.component.html",
  styleUrls: ["./monitor-chart.component.scss"],
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [DatePipe, MatTooltipModule],
  host: { "[class.stretch]": "stretch()" },
})
export class MonitorChartComponent {
  readonly data = input<MonitorCheck[]>([]);
  readonly stretch = input(false, { transform: booleanAttribute });

  constructor() {}

  get emptyChecks() {
    if (this.data().length < 60) {
      return new Array(60 - this.data().length);
    } else {
      return [];
    }
  }

  /** Reason label plus, when the server captured one, what actually went wrong. */
  downReasonText(datapoint: MonitorCheck) {
    const detail = datapoint.reasonDetail;
    // A missed heartbeat has no reason; its detail stands alone, as in the checks table.
    if (datapoint.reason === null && detail) {
      return detail;
    }
    const label = reasonText(datapoint.reason as DownReason | null);
    return detail ? `${label}: ${detail}` : label;
  }
}
