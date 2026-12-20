// SPDX-License-Identifier: GPL-3.0-or-later
package main

import (
	"embed"
	"fmt"
	"io/fs"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"sync/atomic"
	"time"
)

//go:embed web
var files embed.FS

func main() {
	const host = "127.0.0.1:43821"
	const url = "http://" + host + "/"
	l, err := net.Listen("tcp", host)
	if err != nil {
		client := http.Client{Timeout: time.Second}
		response, e := client.Get(url + "alive")
		if e == nil {
			response.Body.Close()
			if response.Header.Get("X-Motion") == "1" {
				openWindow(url)
			}
		}
		return
	}
	root, _ := fs.Sub(files, "web")
	h := http.FileServer(http.FS(root))
	var ping atomic.Int64
	ping.Store(time.Now().Unix())
	go http.Serve(l, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Host != host {
			http.Error(w, "Invalid host", 403)
			return
		}
		w.Header().Set("Cross-Origin-Resource-Policy", "same-origin")
		w.Header().Set("X-Frame-Options", "SAMEORIGIN")
		if r.URL.Path == "/alive" {
			w.Header().Set("X-Motion", "1")
			ping.Store(time.Now().Unix())
			fmt.Fprint(w, "ok")
			return
		}
		h.ServeHTTP(w, r)
	}))
	if os.Getenv("OMEGA_TEST") != "" {
		select {}
	}
	openWindow(url)
	for time.Now().Unix()-ping.Load() < 300 {
		time.Sleep(10 * time.Second)
	}
}

func openWindow(url string) {
	opened := false
	for _, folder := range []string{"ProgramFiles(x86)", "ProgramFiles", "LOCALAPPDATA"} {
		edge := filepath.Join(os.Getenv(folder), "Microsoft", "Edge", "Application", "msedge.exe")
		if filepath.IsAbs(edge) && exec.Command(edge, "--app="+url).Start() == nil {
			opened = true
			break
		}
	}
	if !opened {
		exec.Command("rundll32.exe", "url.dll,FileProtocolHandler", url).Start()
	}
}
