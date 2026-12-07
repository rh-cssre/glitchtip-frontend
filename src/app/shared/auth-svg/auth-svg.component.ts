import {
  Component,
  ChangeDetectionStrategy,
  input,
  signal,
} from "@angular/core";
import { MatProgressSpinnerModule } from "@angular/material/progress-spinner";

const knownSocialProviders = [
  "digitalocean",
  "gitea",
  "github",
  "gitlab",
  "google",
  "keycloak",
  "microsoft",
];

@Component({
  selector: "gt-auth-svg",
  imports: [MatProgressSpinnerModule],
  templateUrl: "./auth-svg.component.html",
  styleUrls: ["./auth-svg.component.scss"],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { "[class.auth]": "source() === 'auth'" },
})
export class AuthSvgComponent {
  readonly text = input("");
  readonly provider = input("");
  readonly source = input<"auth" | "dropdown" | "disconnect" | "">("");
  readonly loading = input(false);
  readonly truncated = signal(false);

  checkTruncated(event: MouseEvent) {
    const el = event.target as HTMLElement;
    this.truncated.set(el.scrollWidth > el.clientWidth);
  }

  getProviderSvgName(provider: string) {
    if (knownSocialProviders.includes(provider)) {
      return `#${provider}`;
    } else {
      return "#openid";
    }
  }
}
