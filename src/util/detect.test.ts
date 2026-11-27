import { describe, expect, it } from 'vitest';

import { detectLanguage, languageFromFileName } from './detect';
import { languageIds } from './highlighting';

const samples: Record<string, string> = {
  markdown: `# Server setup

Install the **mods** first, then see [the guide](https://hostsrc.com/docs).

- step one
- step two

\`\`\`bash
./hlds_run -game cstrike
\`\`\`
`,
  json: `{
  "name": "paste",
  "version": "0.1.0",
  "private": true
}`,
  yaml: `services:
  paste:
    image: ghcr.io/lucko/paste
    ports:
      - 8080:80
  bytebin:
    image: ghcr.io/lucko/bytebin
`,
  toml: `[package]
name = "gamedig"
version = "0.5.0"
edition = "2021"

[dependencies]
serde = { version = "1", features = ["derive"] }
`,
  ini: `[mysqld]
bind-address = 0.0.0.0
max_connections = 500
; tuned for game panels
innodb_buffer_pool_size = 2G
`,
  cfg: `// server.cfg
hostname "hostsrc | Public #1"
rcon_password "changeme"
sv_maxrate 100000
mp_timelimit 30
sv_cheats 0
exec banned.cfg
`,
  nginx: `server {
    listen 80;
    server_name panel.example.com;

    location / {
        proxy_pass http://127.0.0.1:8080;
        proxy_set_header Host $host;
    }
}`,
  log: `L 11/27/2026 - 19:00:01: Log file started (file "logs/L1127000.log") (game "cstrike")
L 11/27/2026 - 19:00:01: "Player<2><STEAM_0:1:1234><CT>" say "hi"
L 11/27/2026 - 19:00:05: World triggered "Round_Start"
`,
  diff: `diff --git a/src/App.tsx b/src/App.tsx
index 240714b..7132c6a 100644
--- a/src/App.tsx
+++ b/src/App.tsx
@@ -1,4 +1,4 @@
-import { useEffect } from 'react';
+import { lazy, useEffect } from 'react';
`,
  pawn: `#include <amxmodx>
#include <fakemeta>

new g_iCount;

public plugin_init()
{
    register_plugin("Hello", "1.0", "hostsrc");
    register_clcmd("say /hello", "cmd_hello");
}

public cmd_hello(id)
{
    client_print(id, print_chat, "Hello!");
    return PLUGIN_HANDLED;
}
`,
  python: `import os

class Server:
    def __init__(self, name):
        self.name = name

    def start(self) -> None:
        if not self.name:
            raise ValueError("no name")
        print(f"starting {self.name}")
`,
  javascript: `const express = require('express');
const app = express();

app.get('/', (req, res) => {
  res.send('ok');
});

module.exports = app;
`,
  typescript: `import type { Theme } from './themes';

export interface Props {
  name: string;
  count: number;
}

export function greet(props: Props): string {
  return \`hi \${props.name}\`;
}
`,
  java: `package me.lucko.paste;

import java.util.List;

public class Main {
    public static void main(String[] args) {
        System.out.println("hello");
    }
}
`,
  kotlin: `package dev.hostsrc

data class Server(val name: String, val port: Int)

fun main() {
    val s = Server("cs", 27015)
    println(s)
}
`,
  go: `package main

import (
	"fmt"
	"os"
)

func main() {
	f, err := os.Open("x")
	if err != nil {
		fmt.Println(err)
	}
	_ = f
}
`,
  rust: `use std::collections::HashMap;

pub fn count(words: &[&str]) -> HashMap<String, usize> {
    let mut map = HashMap::new();
    for w in words {
        *map.entry(w.to_string()).or_insert(0) += 1;
    }
    println!("{:?}", map);
    map
}
`,
  cpp: `#include <iostream>
#include <vector>

int main() {
    std::vector<int> v{1, 2, 3};
    for (auto x : v) std::cout << x << std::endl;
    return 0;
}
`,
  c: `#include <stdio.h>
#include <stdlib.h>

int main(void) {
    char *buf = malloc(64);
    printf("hello\\n");
    free(buf);
    return 0;
}
`,
  csharp: `using System;

namespace Hostsrc
{
    public class Player
    {
        public string Name { get; set; }
        public void Greet() { Console.WriteLine(Name); }
    }
}
`,
  php: `<?php

namespace App\\Http;

class Controller
{
    public function show($id)
    {
        return $this->view('server', ['id' => $id]);
    }
}
`,
  ruby: `require 'json'

class Greeter
  attr_reader :name

  def initialize(name)
    @name = name
  end

  def greet
    [1, 2].each do |i|
      puts "hi #{name} #{i}"
    end
  end
end
`,
  lua: `local M = {}

local function greet(name)
  if name ~= nil then
    print("hi " .. name)
  end
end

for k, v in pairs(M) do
  greet(k)
end

return M
`,
  shell: `#!/usr/bin/env bash
set -euo pipefail

for f in *.log; do
  grep -c ERROR "$f"
done
`,
  shellNoShebang: `sudo apt-get update
cd /home/container
if [ -f server.cfg ]; then
  echo "found config"
fi
ps aux | grep hlds | awk '{print $2}'
`,
  powershell: `$files = Get-ChildItem -Path C:\\logs
foreach ($f in $files) {
    if ($f.Length -gt 1MB) { Write-Host $f.Name }
}
`,
  bat: `@echo off
set GAME=cstrike
hlds.exe -game %GAME% +map de_dust2
:end
`,
  sql: `CREATE TABLE servers (
  id INT PRIMARY KEY,
  name VARCHAR(64)
);

SELECT name FROM servers WHERE id = 1;
`,
  html: `<div class="card">
  <h1>Hello</h1>
  <p>Some <a href="/x">link</a></p>
</div>
`,
  xml: `<?xml version="1.0" encoding="UTF-8"?>
<project>
  <modelVersion>4.0.0</modelVersion>
</project>
`,
  css: `.card {
  display: flex;
  color: #fff;
}

@media (max-width: 600px) {
  .card { display: block; }
}
`,
  scss: `$primary: #0b0b0d;

.card {
  color: $primary;
  &:hover {
    opacity: 0.9;
  }
  @include shadow;
}
`,
  dockerfile: `FROM node:lts AS build
WORKDIR /app
COPY package.json ./
RUN yarn install
CMD ["node", "index.js"]
`,
  hcl: `resource "aws_instance" "web" {
  ami           = "ami-123"
  instance_type = "t3.micro"
}
`,
  graphql: `query GetServer($id: ID!) {
  server(id: $id) {
    name
  }
}
`,
  proto: `syntax = "proto3";

message Ping {
  string host = 1;
}
`,
  elixir: `defmodule Hello do
  @moduledoc "greets"
  def hi(name) do
    name |> String.upcase()
  end
end
`,
  swift: `import SwiftUI

struct ContentView: View {
    var body: some View {
        Text("Hello")
    }
}
`,
  perl: `use strict;
use warnings;

my $name = shift;
print "hi $name\\n";
`,
  sol: `pragma solidity ^0.8.0;

contract Token {
    uint256 public supply;
}
`,
};

samples.markdownLists = `# Plain-uploaded markdown

This was uploaded **without** a content type, like \`curl -T\` does.

- detected
- rendered
`;

const expected: Record<string, string> = {
  shellNoShebang: 'shell',
  markdownLists: 'markdown',
};

describe('detectLanguage', () => {
  for (const [name, text] of Object.entries(samples)) {
    const want = expected[name] ?? name;
    it(`detects ${name}`, () => {
      expect(detectLanguage(text)).toBe(want);
    });
  }

  it('leaves prose as plain text', () => {
    expect(
      detectLanguage(
        'Hey, the server was lagging last night around 9pm.\nCan you check it when you get a chance? Thanks!'
      )
    ).toBe('plain');
  });

  it('leaves empty and tiny input as plain', () => {
    expect(detectLanguage('')).toBe('plain');
    expect(detectLanguage('  \n ')).toBe('plain');
    expect(detectLanguage('hi')).toBe('plain');
  });

  it('treats java stack traces as logs', () => {
    expect(
      detectLanguage(`java.lang.NullPointerException: boom
\tat me.lucko.Foo.bar(Foo.java:12)
\tat me.lucko.Foo.main(Foo.java:5)`)
    ).toBe('log');
  });

  it('only returns ids the editor knows', () => {
    for (const text of Object.values(samples)) {
      expect(languageIds).toContain(detectLanguage(text));
    }
  });

  it('copes with a large paste quickly', () => {
    const big = samples.log.repeat(5000); // ~1 MB
    const start = performance.now();
    expect(detectLanguage(big)).toBe('log');
    expect(performance.now() - start).toBeLessThan(200);
  });
});

describe('languageFromFileName', () => {
  it.each([
    ['plugin.sma', 'pawn'],
    ['admin.sp', 'pawn'],
    ['server.cfg', 'cfg'],
    ['Dockerfile', 'dockerfile'],
    ['nginx.conf', 'nginx'],
    ['C:\\games\\main.tf', 'hcl'],
    ['README.md', 'markdown'],
    ['notes.txt', 'plain'],
    ['app.TSX', 'typescript'],
  ])('%s -> %s', (file, want) => {
    expect(languageFromFileName(file)).toBe(want);
  });

  it('lets content decide for unknown or shared extensions', () => {
    expect(languageFromFileName('site.conf')).toBeUndefined();
    expect(languageFromFileName('Makefile')).toBeUndefined();
    expect(detectLanguage(samples.nginx, 'site.conf')).toBe('nginx');
  });

  it('every mapped language is selectable', () => {
    for (const file of [
      'a.sma',
      'a.toml',
      'a.ps1',
      'a.sol',
      'a.rst',
      'a.coffee',
    ]) {
      expect(languageIds).toContain(languageFromFileName(file));
    }
  });
});
