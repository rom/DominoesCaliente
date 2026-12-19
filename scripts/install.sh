#!/usr/bin/env bash
# Installs Dominoes Caliente as a hardened systemd service.
#
# Usage: sudo scripts/install.sh [-b BINARY] [-p PORT] [-n] [-S] [-A]
#        sudo scripts/install.sh --uninstall
#   -b BINARY   server binary                       (default: ./bin/dominoes, see 'make build')
#   -p PORT     port written into a new /etc/dominoes/dominoes.json (default: 8080)
#   -n          do not enable/start the service
#   -S          skip the SELinux module
#   -A          skip the AppArmor profile
#   -h          this help
#
# What it does:
#   * creates the system user and group "dominoes"
#   * installs the binary to /usr/local/bin/dominoes (root owned, 0755)
#   * creates /etc/dominoes/dominoes.json (if absent) from configs/dominoes.json
#     with data-dir /var/lib/dominoes and listen 127.0.0.1, plus /etc/dominoes/tls
#   * creates /var/lib/dominoes (dominoes:dominoes, 0700)
#   * installs deploy/systemd/* (service + certificate reload path unit)
#   * loads the SELinux module (SELinux enabled and policy devel files present)
#     or the AppArmor profile (AppArmor enabled)
#   * enables and starts dominoes.service
# Configuration and data are kept on --uninstall.
set -euo pipefail

usage() { sed -n '2,24p' "$0" | sed 's/^# \{0,1\}//'; }

root=$(cd "$(dirname "$0")/.." && pwd)
units=(dominoes.service dominoes-certs-reload.path dominoes-certs-reload.service)

if [ "${1:-}" = "--uninstall" ]; then
  [ "$(id -u)" -eq 0 ] || { echo "run as root (sudo)" >&2; exit 1; }
  systemctl disable --now dominoes.service dominoes-certs-reload.path 2>/dev/null || true
  for u in "${units[@]}"; do rm -f "/etc/systemd/system/$u"; done
  systemctl daemon-reload
  rm -f /usr/local/bin/dominoes
  rm -rf /usr/local/share/doc/dominoes
  if command -v semodule >/dev/null && grep -qw dominoes < <(semodule -l 2>/dev/null); then semodule -r dominoes || true; fi
  if [ -f /etc/apparmor.d/usr.local.bin.dominoes ]; then
    apparmor_parser -R /etc/apparmor.d/usr.local.bin.dominoes 2>/dev/null || true
    rm -f /etc/apparmor.d/usr.local.bin.dominoes
  fi
  echo "Uninstalled. Configuration (/etc/dominoes) and data (/var/lib/dominoes) were kept."
  exit 0
fi

bin=$root/bin/dominoes port=8080 start=1 selinux=1 apparmor=1
while getopts "b:p:nSAh" o; do
  case "$o" in
    b) bin=$OPTARG ;;
    p) port=$OPTARG ;;
    n) start=0 ;;
    S) selinux=0 ;;
    A) apparmor=0 ;;
    h) usage; exit 0 ;;
    *) usage >&2; exit 1 ;;
  esac
done
shift $((OPTIND - 1))
[ $# -eq 0 ] || { echo "unexpected argument: $1" >&2; exit 1; }
[ "$(id -u)" -eq 0 ] || { echo "run as root (sudo)" >&2; exit 1; }
[ -x "$bin" ] || { echo "binary $bin not found; run 'make build' first" >&2; exit 1; }
[[ "$port" =~ ^[0-9]+$ ]] && [ "$port" -ge 1 ] && [ "$port" -le 65535 ] || { echo "invalid port: $port" >&2; exit 1; }
command -v systemctl >/dev/null || { echo "systemd is required" >&2; exit 1; }

if ! getent group dominoes >/dev/null; then groupadd --system dominoes; fi
if ! id dominoes >/dev/null 2>&1; then
  useradd --system --gid dominoes --no-create-home --home-dir /var/lib/dominoes \
    --shell "$(command -v nologin || echo /bin/false)" --comment "Dominoes Caliente" dominoes
  echo "created system user dominoes"
fi

install -o root -g root -m 0755 "$bin" /usr/local/bin/dominoes
install -d -o root -g root -m 0755 /usr/local/share/doc/dominoes
for f in INSTALL.md SECURITY.md; do
  [ -f "$root/docs/$f" ] && install -m 0644 "$root/docs/$f" /usr/local/share/doc/dominoes/
done

install -d -o root -g dominoes -m 0750 /etc/dominoes
install -d -o root -g dominoes -m 0750 /etc/dominoes/tls
install -d -o dominoes -g dominoes -m 0700 /var/lib/dominoes
for f in /etc/dominoes/tls/*.pem; do
  [ -e "$f" ] || continue
  chown root:dominoes "$f"
  case "$f" in */ca.pem|*/fullchain.pem) chmod 0644 "$f" ;; *) chmod 0640 "$f" ;; esac
done
if [ ! -f /etc/dominoes/dominoes.json ]; then
  # the example config with production paths; TLS stays off until certificates exist
  /usr/local/bin/dominoes -config "$root/configs/dominoes.json" -data-dir /var/lib/dominoes \
    -listen 127.0.0.1 -port "$port" -tls-cert "" -tls-key "" -http-redirect-port 0 -acme-webroot "" \
    -web-dir "" -print-config > /etc/dominoes/dominoes.json.new
  chown root:dominoes /etc/dominoes/dominoes.json.new
  chmod 0640 /etc/dominoes/dominoes.json.new
  mv /etc/dominoes/dominoes.json.new /etc/dominoes/dominoes.json
  echo "created /etc/dominoes/dominoes.json"
fi
setpriv=()
command -v setpriv >/dev/null && setpriv=(setpriv --reuid=dominoes --regid=dominoes --init-groups --)
"${setpriv[@]}" /usr/local/bin/dominoes -config /etc/dominoes/dominoes.json -check-config

for u in "${units[@]}"; do install -m 0644 "$root/deploy/systemd/$u" "/etc/systemd/system/$u"; done

if [ "$selinux" -eq 1 ] && command -v selinuxenabled >/dev/null && selinuxenabled; then
  if [ -f /usr/share/selinux/devel/Makefile ]; then
    "$root/deploy/selinux/build.sh" "$port"
  else
    echo "SELinux is enabled but selinux-policy-devel is missing; dominoes runs without its own SELinux domain." >&2
  fi
elif [ "$apparmor" -eq 1 ] && [ -d /sys/kernel/security/apparmor ] && command -v apparmor_parser >/dev/null; then
  install -m 0644 "$root/deploy/apparmor/usr.local.bin.dominoes" /etc/apparmor.d/usr.local.bin.dominoes
  apparmor_parser -r /etc/apparmor.d/usr.local.bin.dominoes
  echo "AppArmor profile loaded (dominoes)"
fi

systemctl daemon-reload
if [ "$start" -eq 1 ]; then
  systemctl enable dominoes.service
  systemctl restart dominoes.service
  if [ -f /etc/dominoes/tls/fullchain.pem ]; then systemctl enable --now dominoes-certs-reload.path; fi
  systemctl --no-pager status dominoes.service | head -5 || true
fi
cat <<MSG

Installed. Next steps:
  * edit /etc/dominoes/dominoes.json and: systemctl restart dominoes
  * HTTPS: scripts/gen-selfsigned-cert.sh -o /etc/dominoes/tls -g dominoes
           or scripts/letsencrypt.sh -d your.host.name
  * security exposure report: systemd-analyze security dominoes.service
  * logs: journalctl -u dominoes -f
MSG
