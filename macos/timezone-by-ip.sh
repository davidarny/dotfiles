#!/bin/sh
# Sets the system time zone to the one ipinfo.io reports for this Mac's public IP.
# One source on purpose: databases disagree about some IPs, and a fallback would flip the zone.
set -eu

current_zone() {
  /usr/bin/readlink /etc/localtime | /usr/bin/sed 's|.*/zoneinfo/||'
}

zone=$(/usr/bin/curl -q -fsS --proto '=https' --max-time 10 https://ipinfo.io/timezone)
# systemsetup knows India's zone only by its old name.
[ "$zone" != Asia/Kolkata ] || zone=Asia/Calcutta
previous=$(current_zone)
[ "$zone" != "$previous" ] || exit 0

# systemsetup's exit code and error output are unreliable; the check below decides.
/usr/sbin/systemsetup -settimezone "$zone" >/dev/null 2>&1 || true
# /etc/localtime can be missing for a moment while the zone changes.
/bin/sleep 1
if [ "$(current_zone)" != "$zone" ]; then
  echo "$(/bin/date) Could not set $zone; still $(current_zone)" >&2
  exit 1
fi
echo "$(/bin/date) $previous -> $zone"
