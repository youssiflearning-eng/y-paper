#!/bin/sh
# Run the built site the way the deployment runs it.
#
# The deployment is not always the same as this machine: the runtime may be a
# different Node, the environment is the one in the project, and the loader may
# not allow every kind of module. This script takes an environment file and a
# Node binary and starts the production server with them, which is how the
# "500 on every page" of section 10.1 was reproduced and fixed.
#
#   sh scripts/run-like-vercel.sh .env.production.local
#
# NODE_BIN points at the Node to use; NODE_FLAGS are passed to it.
set -a
. "${1:-.env.production.local}"
set +a
export PORT="${PORT:-4399}"
exec "${NODE_BIN:-node}" ${NODE_FLAGS:-} node_modules/next/dist/bin/next start
