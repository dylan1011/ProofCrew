package main

import (
	"bufio"
	"bytes"
	_ "embed"
	"errors"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"syscall"
	"unsafe"
)

//go:embed payload/proofcrew.deb
var linuxPackage []byte

//go:embed payload/version.txt
var version string

const uninstallKey = `HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall\ProofCrew`

type windows struct{ in *bufio.Reader }

func (w windows) Say(text string) { fmt.Println(text) }

func (w windows) Ask(question string) bool {
	for {
		fmt.Printf("\n%s (yes or no) ", question)
		line, err := w.in.ReadString('\n')
		switch strings.ToLower(strings.TrimSpace(line)) {
		case "y", "yes":
			return true
		case "n", "no":
			return false
		}
		if err != nil {
			return false
		}
		fmt.Println("Please write yes or no.")
	}
}

// system gives the full path in the Windows folder, so a file with the same name in another folder is never started.
func system(name string) string {
	root := os.Getenv("SystemRoot")
	if root == "" {
		root = `C:\Windows`
	}
	if name == "powershell.exe" {
		return filepath.Join(root, "System32", "WindowsPowerShell", "v1.0", name)
	}
	return filepath.Join(root, "System32", name)
}

func command(name string, args ...string) *exec.Cmd {
	c := exec.Command(system(name), args...)
	c.Env = append(os.Environ(), "WSL_UTF8=1")
	return c
}

func exitCode(err error) (int, error) {
	var exit *exec.ExitError
	if errors.As(err, &exit) {
		return exit.ExitCode(), nil
	}
	if err != nil {
		return 1, err
	}
	return 0, nil
}

func (w windows) Run(stdin []byte, name string, args ...string) (int, error) {
	c := command(name, args...)
	c.Stdin, c.Stdout, c.Stderr = os.Stdin, os.Stdout, os.Stderr
	if stdin != nil {
		c.Stdin = bytes.NewReader(stdin)
	}
	return exitCode(c.Run())
}

func (w windows) Output(name string, args ...string) (string, int, error) {
	out, err := command(name, args...).CombinedOutput()
	code, err := exitCode(err)
	return decode(out), code, err
}

// power runs one fixed PowerShell text. Values come in as environment variables, so they are never read as code.
func power(script string, values ...string) error {
	c := command("powershell.exe", "-NoProfile", "-NonInteractive", "-Command", "$ErrorActionPreference='Stop'; "+script)
	c.Env = append(c.Env, values...)
	if out, err := c.CombinedOutput(); err != nil {
		return fmt.Errorf("%w: %s", err, strings.TrimSpace(string(out)))
	}
	return nil
}

func (w windows) RunAsAdmin(name string, args ...string) error {
	return power(`$p = Start-Process -FilePath $env:PC_FILE -ArgumentList $env:PC_ARGS -Verb RunAs -Wait -PassThru; if ($p.ExitCode -ne 0 -and $p.ExitCode -ne 3010) { throw "exit code $($p.ExitCode)" }`,
		"PC_FILE="+system(name), "PC_ARGS="+strings.Join(args, " "))
}

func (w windows) OpenBrowser(url string) error {
	return command("rundll32.exe", "url.dll,FileProtocolHandler", url).Start()
}

func (w windows) Build() int {
	major, minor, build := rtlVersion()
	if major < 10 || (major == 10 && minor > 0) {
		return 0
	}
	return build
}

// The normal question for the version gives an old answer to programs that Windows does not know. This one is always true.
func rtlVersion() (int, int, int) {
	var major, minor, build uint32
	ask := syscall.NewLazyDLL("ntdll.dll").NewProc("RtlGetNtVersionNumbers")
	if ask.Find() != nil {
		return 0, 0, 0
	}
	_, _, _ = ask.Call(uintptr(unsafe.Pointer(&major)), uintptr(unsafe.Pointer(&minor)), uintptr(unsafe.Pointer(&build)))
	return int(major), int(minor), int(build & 0xffff)
}

func home() string    { return filepath.Join(os.Getenv("LOCALAPPDATA"), "Programs", "ProofCrew") }
func program() string { return filepath.Join(home(), "ProofCrew.exe") }
func menu() string {
	return filepath.Join(os.Getenv("APPDATA"), `Microsoft\Windows\Start Menu\Programs`, "ProofCrew.lnk")
}

func (w windows) IsInstalled() bool {
	self, err := os.Executable()
	return err == nil && strings.EqualFold(filepath.Clean(self), program())
}

func (w windows) InstallSelf() error {
	if os.Getenv("LOCALAPPDATA") == "" || os.Getenv("APPDATA") == "" {
		return errors.New("Windows did not say where the folders of this user are")
	}
	self, err := os.Executable()
	if err != nil {
		return err
	}
	if err := os.MkdirAll(home(), 0o755); err != nil {
		return err
	}
	if err := copyFile(self, program()); err != nil {
		return fmt.Errorf("%w. If ProofCrew is open, close it and try again", err)
	}
	if err := power(`$s = (New-Object -ComObject WScript.Shell).CreateShortcut($env:PC_LINK); $s.TargetPath = $env:PC_EXE; $s.WorkingDirectory = $env:USERPROFILE; $s.Description = 'Open the ProofCrew office'; $s.Save()`, "PC_LINK="+menu(), "PC_EXE="+program()); err != nil {
		return err
	}
	for name, value := range map[string]string{"DisplayName": "ProofCrew", "DisplayVersion": version, "Publisher": "ProofCrew", "DisplayIcon": program(), "InstallLocation": home(), "UninstallString": `"` + program() + `" --remove-from-windows`} {
		if out, err := command("reg.exe", "add", uninstallKey, "/v", name, "/t", "REG_SZ", "/d", value, "/f").CombinedOutput(); err != nil {
			return fmt.Errorf("%w: %s", err, strings.TrimSpace(string(out)))
		}
	}
	return nil
}

// copyFile writes a new file first and then changes the name, so a stop in the middle leaves no half program.
func copyFile(from, to string) error {
	in, err := os.Open(from)
	if err != nil {
		return err
	}
	defer in.Close()
	out, err := os.CreateTemp(filepath.Dir(to), "new-*.exe")
	if err != nil {
		return err
	}
	defer os.Remove(out.Name())
	if _, err := io.Copy(out, in); err != nil {
		return errors.Join(err, out.Close())
	}
	if err := out.Close(); err != nil {
		return err
	}
	return os.Rename(out.Name(), to)
}

func (w windows) RemoveSelf() error {
	if err := os.Remove(menu()); err != nil && !errors.Is(err, os.ErrNotExist) {
		return err
	}
	if out, err := command("reg.exe", "delete", uninstallKey, "/f").CombinedOutput(); err != nil {
		return fmt.Errorf("%w: %s", err, strings.TrimSpace(string(out)))
	}
	// A running program cannot delete itself. PowerShell waits until it has ended, and deletes only this one file and its empty folder.
	c := command("powershell.exe", "-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-Command", `Wait-Process -Id $env:PC_ID -ErrorAction SilentlyContinue; Remove-Item -LiteralPath $env:PC_EXE; Remove-Item -LiteralPath $env:PC_DIR`)
	c.Env = append(c.Env, fmt.Sprintf("PC_ID=%d", os.Getpid()), "PC_EXE="+program(), "PC_DIR="+home())
	return c.Start()
}

func main() {
	w := windows{bufio.NewReader(os.Stdin)}
	app := &App{Computer: w, Version: strings.TrimSpace(version), Package: linuxPackage}
	args := os.Args[1:]
	var code int
	var err error
	switch {
	case len(args) == 0:
		code, err = app.Start()
	case args[0] == "--remove-from-windows":
		code, err = app.Remove()
	default:
		code, err = app.Pass(args)
	}
	if err != nil {
		fmt.Fprintln(os.Stderr, "\nError:", err)
		if code == 0 {
			code = 1
		}
	}
	// After a double click, the window would close before anybody can read it.
	if len(args) == 0 || args[0] == "--remove-from-windows" {
		fmt.Print("\nPress Enter to close this window.")
		_, _ = w.in.ReadString('\n')
	}
	os.Exit(code)
}
