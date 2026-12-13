#!/bin/sh
# remote_checks.sh — machine-health-check 的远端探测载荷（只读）。
# 由 run_health_check.sh 经 fterm exec 投递到目标机器执行。
# 兼容性优先：所有探测均容忍缺失（2>/dev/null + 缺省值），缺什么少什么标记，绝不报错中断。
# 输出契约见 SKILL.md「解析输出标记」。

emit() { printf 'CHK %s=%s\n' "$1" "$2" 2>/dev/null; }
raw_start() { printf 'RAW-START %s\n' "$1"; }
raw_end() { printf 'RAW-END %s\n' "$1"; }

# ── 基础信息 ──────────────────────────────────────────────
emit host "$(hostname 2>/dev/null || echo unknown)"
emit date "$(date '+%F %T %Z' 2>/dev/null)"
emit kernel "$(uname -r 2>/dev/null)"
_os="$(head -n 1 /etc/os-release 2>/dev/null | sed 's/PRETTY_NAME=//; s/"//g')"
emit os "${_os:-$(uname -s 2>/dev/null)}"

_uptime_line="$(uptime 2>/dev/null)"
emit uptime_raw "${_uptime_line:-unknown}"

_cores="$(nproc 2>/dev/null || grep -c '^processor' /proc/cpuinfo 2>/dev/null || sysctl -n hw.ncpu 2>/dev/null || echo 0)"
emit cores "$_cores"

# 负载：优先 /proc/loadavg，退回 uptime 解析
if [ -r /proc/loadavg ]; then
    set -- $(cat /proc/loadavg 2>/dev/null)
    emit load1 "$1"; emit load5 "$2"; emit load15 "$3"
else
    _l1="$(printf '%s\n' "$_uptime_line" | sed -n 's/.*load average[s]*: \([0-9.]*\).*/\1/p')"
    _l5="$(printf '%s\n' "$_uptime_line" | sed -n 's/.*load average[s]*: [0-9.]*[ ,]*\([0-9.]*\).*/\1/p')"
    _l15="$(printf '%s\n' "$_uptime_line" | sed -n 's/.*load average[s]*: [0-9.]*[ ,]*[0-9.]*[ ,]*\([0-9.]*\).*/\1/p')"
    emit load1 "${_l1:-0}"; emit load5 "${_l5:-0}"; emit load15 "${_l15:-0}"
fi

# ── 内存（/proc/meminfo 优先，free 退回） ─────────────────
if [ -r /proc/meminfo ]; then
    _total=$(awk '/^MemTotal:/{print int($2/1024)}' /proc/meminfo 2>/dev/null)
    _avail=$(awk '/^MemAvailable:/{print int($2/1024)}' /proc/meminfo 2>/dev/null)
    [ -z "$_avail" ] && _avail=$(awk '/^MemFree:/{f=int($2/1024)} /^Buffers:/{b=int($2/1024)} /^Cached:/{c=int($2/1024)} END{print f+b+c}' /proc/meminfo 2>/dev/null)
    _swapt=$(awk '/^SwapTotal:/{print int($2/1024)}' /proc/meminfo 2>/dev/null)
    _swapf=$(awk '/^SwapFree:/{print int($2/1024)}' /proc/meminfo 2>/dev/null)
else
    _total=$(free -m 2>/dev/null | awk '/^Mem:/{print $2}')
    _avail=$(free -m 2>/dev/null | awk '/^Mem:/{print $7}')
    _swapt=$(free -m 2>/dev/null | awk '/^Swap:/{print $2}')
    _swapf=$(free -m 2>/dev/null | awk '/^Swap:/{print $4}')
fi
emit mem_total_mb "${_total:-0}"
emit mem_avail_mb "${_avail:-0}"
if [ -n "$_total" ] && [ "$_total" -gt 0 ] 2>/dev/null && [ -n "$_avail" ]; then
    emit mem_used_pct $(( (_total - _avail) * 100 / _total ))
else
    emit mem_used_pct "NA"
fi
if [ -n "$_swapt" ] && [ "$_swapt" -gt 0 ] 2>/dev/null && [ -n "$_swapf" ]; then
    emit swap_used_pct $(( (_swapt - _swapf) * 100 / _swapt ))
else
    emit swap_used_pct 0
fi

# ── 磁盘与 inode（过滤伪文件系统；只输出百分比可解析的行） ─────────
_disk_filter() { awk 'NR>1 && $1 !~ /^(tmpfs|devtmpfs|udev|overlay|shm|none|cgroup|squashfs|map|autofs)/'; }
raw_start df
df -hP 2>/dev/null | _disk_filter
raw_end df
df -hP 2>/dev/null | _disk_filter | awk '$5 ~ /^[0-9]+%$/ { gsub(/%/, "", $5); printf "DISK %s %s %s\n", $1, $6, $5 }' 2>/dev/null
df -iP 2>/dev/null | _disk_filter | awk '$5 ~ /^[0-9]+%$/ { gsub(/%/, "", $5); printf "INODE %s %s %s\n", $1, $6, $5 }' 2>/dev/null

# ── 进程 ─────────────────────────────────────────────────
emit procs_total "$(ps aux 2>/dev/null | wc -l | tr -d ' ')"
emit zombies "$(ps -eo stat= 2>/dev/null | grep -c '^Z' || ps aux 2>/dev/null | awk '$8 ~ /^Z/' | wc -l)"
ps aux 2>/dev/null | sort -rnk4 | head -n 4 | tail -n 3 | awk '{printf "TOPMEM %s %s\n", $4, substr($0, index($0, $11), 48)}' 2>/dev/null
ps aux 2>/dev/null | sort -rnk3 | head -n 4 | tail -n 3 | awk '{printf "TOPCPU %s %s\n", $3, substr($0, index($0, $11), 48)}' 2>/dev/null

# ── 网络 ─────────────────────────────────────────────────
_ports=$(ss -tlnH 2>/dev/null | wc -l | tr -d ' ')
[ -z "$_ports" ] || [ "$_ports" -eq 0 ] 2>/dev/null && _ports=$(netstat -tln 2>/dev/null | grep -c LISTEN)
emit ports_listen "${_ports:-0}"
_estab=$(ss -tnH state established 2>/dev/null | wc -l | tr -d ' ')
[ -z "$_estab" ] || [ "$_estab" -eq 0 ] 2>/dev/null && _estab=$(netstat -tn 2>/dev/null | grep -c ESTABLISHED)
emit estab_conns "${_estab:-0}"

# ── SSH 存活 ─────────────────────────────────────────────
if pgrep -x sshd >/dev/null 2>&1; then
    emit sshd yes
elif systemctl is-active sshd >/dev/null 2>&1 || systemctl is-active ssh >/dev/null 2>&1; then
    emit sshd yes
else
    emit sshd "unknown"
fi

# ── OOM 痕迹（只读检索，容错） ────────────────────────────
emit oom_dmesg "$(dmesg 2>/dev/null | grep -ci 'out of memory\|oom-kill' || echo 0)"
_oomlog=0
for _f in /var/log/messages /var/log/syslog /var/log/kern.log; do
    [ -r "$_f" ] && _c=$(grep -ci 'out of memory\|oom-kill' "$_f" 2>/dev/null) && _oomlog=$((_oomlog + _c))
done
emit oom_log "$_oomlog"

# ── 大日志（>512MB，只查 /var/log 两层，避免慢扫描） ───────
if find /var/log -maxdepth 2 -type f -size +512M -printf '%s %p\n' 2>/dev/null | head -n 5 | grep -q .; then
    find /var/log -maxdepth 2 -type f -size +512M -printf '%s %p\n' 2>/dev/null | sort -rn | head -n 5 | \
        awk '{printf "BIGLOG %d %s\n", int($1/1048576), $2}'
elif ls -la /var/log 2>/dev/null | grep -q .; then
    ls -la /var/log 2>/dev/null | awk '$5 > 536870912 {printf "BIGLOG %d %s\n", int($5/1048576), $NF}' | head -n 5
fi

# ── 内存原始证据 ─────────────────────────────────────────
raw_start free
free -m 2>/dev/null || awk '/^Mem(Total|Available)|^Swap(Total|Free)/' /proc/meminfo 2>/dev/null
raw_end free

exit 0
