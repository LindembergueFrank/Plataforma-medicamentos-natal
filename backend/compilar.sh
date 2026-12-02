#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p build/classes
find src/main/java -name '*.java' > build/fontes-web.txt
echo backend/ConsultaCatalogo.java >> build/fontes-web.txt
java -m jdk.compiler/com.sun.tools.javac.Main -source 17 -target 17 -encoding UTF-8 -d build/classes @build/fontes-web.txt
