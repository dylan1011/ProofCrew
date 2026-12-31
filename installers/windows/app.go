// ProofCrew.exe: prepares Windows for ProofCrew and opens the office.
//
// ProofCrew itself is a Linux program, because its locked room needs Linux. Windows has a small Linux inside, called
// WSL2. This program sets it up after a yes, puts ProofCrew into it, and opens the office in the browser of Windows.
// Every step looks first if it is already done, so the program can be started again at any time.
package main

import (
	"encoding/binary"
	"fmt"
	"regexp"
	"strings"
	"unicode/utf16"
)

// Computer is everything that this program needs from Windows. Tests use a stand-in.
type Computer interface {
	Say(text string)
	Ask(question string) bool
	// Run shows the program in this window. The answer is its exit code, or an error when it could not start.
	Run(stdin []byte, name string, args ...string) (int, error)
	Output(name string, args ...string) (string, int, error)
	// RunAsAdmin lets Windows ask the user for administrator rights.
	RunAsAdmin(name string, args ...string) error
	OpenBrowser(url string) error
	Build() int
	InstallSelf() error
	IsInstalled() bool
	RemoveSelf() error
}

// App holds the Linux package of the same version.
type App struct {
	Computer
	Version string
	Package []byte
}

const minBuild = 19041 // Windows 10, version 2004: the first one with "wsl --install"

type distro struct {
	name    string
	version string
}

// decode reads both forms: older versions of wsl.exe write UTF-16, newer ones UTF-8.
func decode(raw []byte) string {
	zeros := 0
	for _, b := range raw {
		if b == 0 {
			zeros++
		}
	}
	if zeros == 0 || zeros*4 < len(raw) {
		return strings.TrimPrefix(string(raw), "\ufeff")
	}
	words := make([]uint16, 0, len(raw)/2)
	for i := 0; i+1 < len(raw); i += 2 {
		words = append(words, binary.LittleEndian.Uint16(raw[i:]))
	}
	return strings.TrimPrefix(string(utf16.Decode(words)), "\ufeff")
}

var row = regexp.MustCompile(`^\s*(\*?)\s*([A-Za-z0-9._-]+)\s+\S.*\s([12])\s*$`)

// pick finds an Ubuntu or Debian in the list of "wsl --list --verbose". The default one wins, then the first one.
func pick(list string) (distro, bool) {
	var found distro
	ok := false
	for _, line := range strings.Split(list, "\n") {
		m := row.FindStringSubmatch(strings.TrimRight(line, "\r"))
		if m == nil {
			continue
		}
		low := strings.ToLower(m[2])
		if !strings.HasPrefix(low, "ubuntu") && !strings.HasPrefix(low, "debian") {
			continue
		}
		if !ok || m[1] == "*" {
			found, ok = distro{m[2], m[3]}, true
		}
	}
	return found, ok
}

func inside(d distro, more ...string) []string { return append([]string{"-d", d.name}, more...) }

// Scripts get their values as arguments, never as a part of their text.
const (
	isReady   = `v=$(dpkg-query -W -f='${Version}' proofcrew 2>/dev/null) && [ -x /usr/bin/proofcrew ] && dpkg --compare-versions "$v" ge "$1"`
	install   = `set -e; d=$(mktemp -d); trap 'rm -rf "$d"' EXIT; cat > "$d/proofcrew.deb"; chmod 755 "$d"; chmod 644 "$d/proofcrew.deb"; export DEBIAN_FRONTEND=noninteractive; apt-get update; apt-get install -y "$d/proofcrew.deb"`
	isSetUp   = `[ -f "${PROOFCREW_HOME:-$HOME/.proofcrew}/settings.json" ]`
	runSetup  = `exec proofcrew setup`
	runOffice = `exec proofcrew office`
)

// linux finds a usable Linux, or prepares one. An empty name means: stop here, everything was said.
func (a *App) linux() (distro, error) {
	if _, code, err := a.Output("wsl.exe", "--status"); err != nil || code != 0 {
		a.Say("ProofCrew works in WSL2, the small Linux that belongs to Windows. It is not on this computer yet.")
		if !a.Ask("Let Windows install it now? Windows asks for your permission, and you restart the computer one time.") {
			return distro{}, nil
		}
		if err := a.RunAsAdmin("wsl.exe", "--install", "--no-distribution"); err != nil {
			return distro{}, fmt.Errorf("Windows did not install WSL: %w", err)
		}
		a.Say("Now restart the computer. Then open ProofCrew from the Start menu, and it goes on from here.")
		return distro{}, nil
	}
	list := func() (distro, bool) {
		text, _, err := a.Output("wsl.exe", "--list", "--verbose")
		if err != nil {
			return distro{}, false
		}
		return pick(text)
	}
	d, ok := list()
	if !ok {
		a.Say("WSL is ready, but it has no Ubuntu yet.")
		if !a.Ask("Install Ubuntu from Microsoft now? You choose a name and a password for it. When you see a line that ends with $, write: exit") {
			return distro{}, nil
		}
		if _, err := a.Run(nil, "wsl.exe", "--install", "-d", "Ubuntu"); err != nil {
			return distro{}, fmt.Errorf("Ubuntu was not installed: %w", err)
		}
		if d, ok = list(); !ok {
			a.Say("Ubuntu is not ready yet. If Windows asks for a restart, do it. Then open ProofCrew again.")
			return distro{}, nil
		}
	}
	if d.version != "2" {
		a.Say("Your " + d.name + " uses the old WSL 1, where the locked room does not work. Change it one time with this command, then open ProofCrew again:\n\n  wsl --set-version " + d.name + " 2")
		return distro{}, nil
	}
	return d, nil
}

var officeLink = regexp.MustCompile(`http://127\.0\.0\.1:\d{2,5}/#[0-9a-f]{20,}`)

// Start is the double click.
func (a *App) Start() (int, error) {
	a.Say("ProofCrew " + a.Version)
	if a.Build() < minBuild {
		a.Say("This Windows is too old. You need Windows 11, or Windows 10 with version 2004 or newer.")
		return 1, nil
	}
	if !a.IsInstalled() {
		if !a.Ask("Put ProofCrew on this computer, with an entry in the Start menu?") {
			return 1, nil
		}
		if err := a.InstallSelf(); err != nil {
			return 1, fmt.Errorf("ProofCrew could not be saved: %w", err)
		}
	}
	d, err := a.linux()
	if err != nil || d.name == "" {
		return 1, err
	}
	if _, code, err := a.Output("wsl.exe", inside(d, "-e", "sh", "-c", isReady, "sh", a.Version)...); err != nil || code != 0 {
		a.Say("\nProofCrew and the programs it needs are now installed in " + d.name + ". This can take some minutes.")
		if code, err := a.Run(a.Package, "wsl.exe", inside(d, "-u", "root", "-e", "sh", "-c", install)...); err != nil || code != 0 {
			return 1, fmt.Errorf("the installation in %s failed (exit code %d). Its own words are above", d.name, code)
		}
	}
	if _, code, err := a.Output("wsl.exe", inside(d, "-e", "sh", "-c", isSetUp)...); err != nil || code != 0 {
		if code, err := a.Run(nil, "wsl.exe", inside(d, "--cd", "~", "-e", "bash", "-lc", runSetup)...); err != nil || code != 0 {
			a.Say("\nThe setup is not finished. Open ProofCrew again to go on.")
			return 1, err
		}
	}
	text, code, err := a.Output("wsl.exe", inside(d, "--cd", "~", "-e", "bash", "-lc", runOffice)...)
	link := officeLink.FindString(text)
	if err != nil || code != 0 || link == "" {
		return 1, fmt.Errorf("the office did not open. It said: %s", strings.TrimSpace(text))
	}
	a.Say("\nThe office: " + link)
	if err := a.OpenBrowser(link); err != nil {
		a.Say("The browser did not open. Copy the link above.")
	}
	a.Say("\nKeep this window open while the crew works. When you close it, Windows can stop the crew. Your work is saved.")
	// WSL stops when no window uses it. This call holds it open.
	_, err = a.Run(nil, "wsl.exe", inside(d, "-e", "sleep", "infinity")...)
	return 0, err
}

// Pass sends a command to the program in Linux, for example: ProofCrew.exe status
func (a *App) Pass(args []string) (int, error) {
	text, _, err := a.Output("wsl.exe", "--list", "--verbose")
	d, ok := pick(text)
	if err != nil || !ok {
		return 1, fmt.Errorf("ProofCrew is not set up yet. Open it without a command first")
	}
	return a.Run(nil, "wsl.exe", inside(d, append([]string{"-e", "proofcrew"}, args...)...)...)
}

// Remove is called by "Installed apps" in the settings of Windows. Projects and settings in Linux stay.
func (a *App) Remove() (int, error) {
	if !a.Ask("Remove ProofCrew from this computer? Your projects stay.") {
		return 1, nil
	}
	if text, _, err := a.Output("wsl.exe", "--list", "--verbose"); err == nil {
		if d, ok := pick(text); ok {
			if code, err := a.Run(nil, "wsl.exe", inside(d, "-u", "root", "-e", "apt-get", "remove", "-y", "proofcrew")...); err != nil || code != 0 {
				a.Say("The part in " + d.name + " could not be removed. You can do it there with: sudo apt remove proofcrew")
			}
		}
	}
	if err := a.RemoveSelf(); err != nil {
		return 1, err
	}
	a.Say("ProofCrew is removed. Ubuntu and WSL stay, because other programs can use them.")
	return 0, nil
}
