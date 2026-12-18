const [major, minor] = process.versions.node.split(".").map(Number)
if (major < 26 || (major === 26 && minor < 4)) {
  console.error(`OpenTUI requires Node.js 26.4.0 or newer; detected ${process.version}.`)
  console.error("Switch runtimes with: nvm use 26.15.1")
  process.exit(1)
}
