package main

import (
	"errors"
	"strings"
	"testing"
	"unicode/utf16"
)

// fake is a stand-in for Windows. It writes down every command.
type fake struct {
	answers    []bool
	said, did  []string
	build      int
	installed  bool
	reply      map[string]func() (string, int, error)
	runs       map[string]func(stdin []byte) (int, error)
	adminError error
}

func (f *fake) Say(t string) { f.said = append(f.said, t) }
func (f *fake) Ask(q string) bool {
	if len(f.answers) == 0 {
		panic("no answer for: " + q)
	}
	a := f.answers[0]
	f.answers = f.answers[1:]
	return a
}
func (f *fake) Output(name string, args ...string) (string, int, error) {
	line := name + " " + strings.Join(args, " ")
	for part, r := range f.reply {
		if strings.Contains(line, part) {
			return r()
		}
	}
	return "", 0, nil
}
func (f *fake) Run(stdin []byte, name string, args ...string) (int, error) {
	line := name + " " + strings.Join(args, " ")
	f.did = append(f.did, line)
	for part, r := range f.runs {
		if strings.Contains(line, part) {
			return r(stdin)
		}
	}
	return 0, nil
}
func (f *fake) RunAsAdmin(name string, args ...string) error {
	f.did = append(f.did, "admin: "+name+" "+strings.Join(args, " "))
	return f.adminError
}
func (f *fake) OpenBrowser(u string) error { f.did = append(f.did, "browser: "+u); return nil }
func (f *fake) Build() int                 { return f.build }
func (f *fake) InstallSelf() error         { f.did = append(f.did, "install"); f.installed = true; return nil }
func (f *fake) IsInstalled() bool          { return f.installed }
func (f *fake) RemoveSelf() error          { f.did = append(f.did, "remove"); return nil }

func say(text string, code int) func() (string, int, error) {
	return func() (string, int, error) { return text, code, nil }
}

const ubuntu = "  NAME              STATE           VERSION\r\n* docker-desktop    Running         2\r\n  Ubuntu            Stopped         2\r\n"
const link = "http://127.0.0.1:4321/#323a630e0f66f618d0f245a32dbefa710c317b50ced87d04"

func ready() *fake {
	return &fake{build: 22631, installed: true, runs: map[string]func([]byte) (int, error){}, reply: map[string]func() (string, int, error){"--list": say(ubuntu, 0), "proofcrew office": say(link+"\n", 0)}}
}
func start(t *testing.T, f *fake) (int, error) {
	t.Helper()
	return (&App{Computer: f, Version: "9.9.9", Package: []byte("deb")}).Start()
}

func TestEverythingIsReady(t *testing.T) {
	f := ready()
	if code, err := start(t, f); code != 0 || err != nil {
		t.Fatal(code, err)
	}
	want := "browser: " + link + "|wsl.exe -d Ubuntu -e sleep infinity"
	if got := strings.Join(f.did, "|"); got != want {
		t.Fatalf("got %s", got)
	}
}

func TestFirstStart(t *testing.T) {
	f := ready()
	f.installed, f.answers = false, []bool{true}
	f.reply["dpkg-query"], f.reply["settings.json"] = say("", 1), say("", 1)
	var sent string
	f.runs["apt-get install"] = func(in []byte) (int, error) { sent = string(in); return 0, nil }
	if code, err := start(t, f); code != 0 || err != nil {
		t.Fatal(code, err)
	}
	if sent != "deb" || len(f.did) != 5 || f.did[0] != "install" || !strings.Contains(f.did[1], "-u root") || !strings.Contains(f.did[2], "proofcrew setup") || strings.Contains(f.did[2], "root") {
		t.Fatalf("%q %q", sent, f.did)
	}
}

func TestNothingHappensWithoutAYes(t *testing.T) {
	f := ready()
	f.installed, f.answers = false, []bool{false}
	if code, _ := start(t, f); code != 1 || len(f.did) != 0 {
		t.Fatal(code, f.did)
	}
	f = ready()
	f.reply["--status"], f.answers = say("", 1), []bool{false}
	if code, _ := start(t, f); code != 1 || len(f.did) != 0 {
		t.Fatal(code, f.did)
	}
}

func TestNoWsl(t *testing.T) {
	f := ready()
	f.reply["--status"], f.answers = say("", 50), []bool{true}
	if code, err := start(t, f); code != 1 || err != nil || len(f.did) != 1 || f.did[0] != "admin: wsl.exe --install --no-distribution" || !strings.Contains(f.said[len(f.said)-1], "restart") {
		t.Fatal(code, err, f.did, f.said)
	}
	f = ready()
	f.reply["--status"], f.answers, f.adminError = say("", 50), []bool{true}, errors.New("the user said no")
	if code, err := start(t, f); code != 1 || err == nil {
		t.Fatal(code, err)
	}
}

func TestNoUbuntuAndOldWsl(t *testing.T) {
	f := ready()
	lists := []string{"", ubuntu}
	f.reply["--list"] = func() (string, int, error) { l := lists[0]; lists = lists[1:]; return l, 0, nil }
	f.answers = []bool{true}
	if code, err := start(t, f); code != 0 || err != nil || f.did[0] != "wsl.exe --install -d Ubuntu" {
		t.Fatal(code, err, f.did)
	}
	f = ready()
	f.reply["--list"] = say("* Ubuntu-24.04  Running  1\n", 0)
	if code, _ := start(t, f); code != 1 || !strings.Contains(f.said[len(f.said)-1], "--set-version Ubuntu-24.04 2") {
		t.Fatal(code, f.said)
	}
}

func TestProblemsStopIt(t *testing.T) {
	f := ready()
	f.build = 18363
	if code, _ := start(t, f); code != 1 || len(f.did) != 0 {
		t.Fatal("old Windows", f.did)
	}
	f = ready()
	f.reply["dpkg-query"] = say("", 1)
	f.runs["apt-get install"] = func([]byte) (int, error) { return 100, nil }
	if code, err := start(t, f); code != 1 || err == nil || len(f.did) != 1 {
		t.Fatal(code, err, f.did)
	}
	f = ready()
	f.reply["proofcrew office"] = say("http://evil.example/#aaaaaaaaaaaaaaaaaaaaaaaa", 0)
	if code, err := start(t, f); code != 1 || err == nil || len(f.did) != 0 {
		t.Fatal("a wrong link is never opened", f.did)
	}
}

func TestDecodeAndPick(t *testing.T) {
	var raw []byte
	for _, w := range utf16.Encode([]rune("\ufeff" + ubuntu)) {
		raw = append(raw, byte(w), byte(w>>8))
	}
	for _, text := range []string{decode(raw), decode([]byte(ubuntu))} {
		if d, ok := pick(text); !ok || d != (distro{"Ubuntu", "2"}) {
			t.Fatal(d, ok)
		}
	}
	// The words of the table depend on the language of Windows.
	if d, ok := pick("  NAME  STATUS  VERSION\n  Debian  Wird ausgef\u00fchrt  2\n* Ubuntu-22.04  Beendet  2\n"); !ok || d.name != "Ubuntu-22.04" {
		t.Fatal(d, ok)
	}
	if _, ok := pick("Windows Subsystem for Linux has no installed distributions.\n"); ok {
		t.Fatal("no distro")
	}
	if decode(nil) != "" {
		t.Fatal("empty")
	}
}

func TestPassAndRemove(t *testing.T) {
	f := ready()
	a := &App{Computer: f}
	if code, err := a.Pass([]string{"build", "a page; rm -rf /", "--ask"}); code != 0 || err != nil || f.did[0] != "wsl.exe -d Ubuntu -e proofcrew build a page; rm -rf / --ask" {
		t.Fatal(code, err, f.did)
	}
	f.did, f.answers = nil, []bool{true}
	if code, err := a.Remove(); code != 0 || err != nil || len(f.did) != 2 || f.did[1] != "remove" {
		t.Fatal(code, err, f.did)
	}
	f.did, f.answers = nil, []bool{false}
	if code, _ := a.Remove(); code != 1 || len(f.did) != 0 {
		t.Fatal(code, f.did)
	}
}
