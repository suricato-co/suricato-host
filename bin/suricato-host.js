#!/usr/bin/env node
import { runCli } from '../src/cli/run-cli.js'

const exitCode = await runCli()

process.exit(exitCode)
