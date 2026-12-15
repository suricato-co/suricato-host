#!/usr/bin/env node
import { runCli } from '../src/cli/runCli.js'

const exitCode = await runCli()

process.exit(exitCode)
