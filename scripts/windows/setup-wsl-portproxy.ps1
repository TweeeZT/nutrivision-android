param(
    [int]$ListenPort = 0,
    [int[]]$ListenPorts = @(8000, 8081),
    [string]$ListenAddress = "0.0.0.0",
    [string]$WslDistro = "",
    [switch]$SkipFirewall
)

$ErrorActionPreference = "Stop"

function Require-Admin {
    $currentIdentity = [Security.Principal.WindowsIdentity]::GetCurrent()
    $principal = New-Object Security.Principal.WindowsPrincipal($currentIdentity)
    if (-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
        Write-Error "Please run this script in PowerShell as Administrator."
    }
}

function Get-WslIp([string]$DistroName) {
    $cmd = "hostname -I"
    if ([string]::IsNullOrWhiteSpace($DistroName)) {
        $output = wsl -e sh -lc $cmd
    }
    else {
        $output = wsl -d $DistroName -e sh -lc $cmd
    }

    if (-not $output) {
        throw "Cannot read WSL IP. Make sure WSL is running."
    }

    $firstIp = ($output.Trim() -split "\\s+")[0]
    if (-not $firstIp) {
        throw "WSL IP is empty."
    }
    return $firstIp
}

function Remove-OldPortProxy([string]$ListenAddr, [int]$Port) {
    netsh interface portproxy delete v4tov4 listenaddress=$ListenAddr listenport=$Port | Out-Null
}

function Add-PortProxy([string]$ListenAddr, [int]$Port, [string]$TargetIp) {
    netsh interface portproxy add v4tov4 listenaddress=$ListenAddr listenport=$Port connectaddress=$TargetIp connectport=$Port | Out-Null
}

function Ensure-FirewallRule([int]$Port) {
    $ruleName = "NutriVision-WSL-$Port"
    $existing = Get-NetFirewallRule -DisplayName $ruleName -ErrorAction SilentlyContinue
    if (-not $existing) {
        New-NetFirewallRule -DisplayName $ruleName -Direction Inbound -Action Allow -Protocol TCP -LocalPort $Port | Out-Null
    }
}

function Show-HostWifiIp {
    # 1) Prefer active default-route interface (usually Wi-Fi/Ethernet used to access internet)
    $route = Get-NetRoute -DestinationPrefix "0.0.0.0/0" -ErrorAction SilentlyContinue |
        Sort-Object RouteMetric, InterfaceMetric |
        Select-Object -First 1

    $preferred = @()
    if ($route) {
        $preferred = Get-NetIPAddress -AddressFamily IPv4 -InterfaceIndex $route.InterfaceIndex -ErrorAction SilentlyContinue |
            Where-Object {
                $_.IPAddress -notlike "169.254.*" -and
                $_.IPAddress -ne "127.0.0.1"
            } |
            Select-Object -ExpandProperty IPAddress
    }

    # 2) Fallback: list non-virtual adapter IPs
    $fallback = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
        Where-Object {
            $_.IPAddress -notlike "169.254.*" -and
            $_.IPAddress -ne "127.0.0.1" -and
            $_.InterfaceAlias -notmatch "vEthernet|WSL|Hyper-V|Loopback|Docker|VMware|VirtualBox|Tailscale|ZeroTier"
        } |
        Select-Object -ExpandProperty IPAddress

    $ips = @(@($preferred) + @($fallback) | Select-Object -Unique)

    Write-Host "Possible host IP(s) for phone access (LAN):"
    if ($ips.Count -eq 0) {
        Write-Host " - Not detected automatically. Run 'ipconfig' and use IPv4 of Wi-Fi adapter."
    }
    else {
        $ips | ForEach-Object { Write-Host " - $_" }
    }
}

Require-Admin

$wslIp = Get-WslIp -DistroName $WslDistro
$portsToProxy = if ($ListenPort -gt 0) { @($ListenPort) } else { $ListenPorts }

foreach ($port in $portsToProxy) {
    Remove-OldPortProxy -ListenAddr $ListenAddress -Port $port
    Add-PortProxy -ListenAddr $ListenAddress -Port $port -TargetIp $wslIp

    if (-not $SkipFirewall) {
        Ensure-FirewallRule -Port $port
    }

    Write-Host "Portproxy updated successfully."
    Write-Host "Windows $ListenAddress`:$port -> WSL $wslIp`:$port"
}

Show-HostWifiIp
Write-Host "Test backend from phone: http://<HOST_IP>:8000/api/v1/health"
Write-Host "Expo Metro must be reachable from phone at: http://<HOST_IP>:8081"
