#!/usr/bin/env bash
# hetzner-setup.sh — provision the Repeat production VPS on Hetzner Cloud.
#
# Creates a CX32 VPS in Falkenstein (fsn1) with Ubuntu 24.04.
# Idempotent: if a server named 'repeat-prod' already exists, just prints its IP.
#
# Prerequisites:
#   - hcloud CLI installed (brew install hcloud / https://github.com/hetznercloud/cli)
#   - HCLOUD_TOKEN env var set (from Hetzner Cloud Console → API Tokens)
#   - HETZNER_SSH_KEY_NAME env var set (name of SSH key added to your Hetzner project)
#
# Usage:
#   HCLOUD_TOKEN=xxx HETZNER_SSH_KEY_NAME=my-key ./hetzner-setup.sh
#
# Output:
#   Prints the server IPv4 address to stdout. Use this to configure DNS.

set -euo pipefail

# ─── Config ────────────────────────────────────────────────────────────────
SERVER_NAME="repeat-prod"
SERVER_TYPE="cx32"           # 4 vCPU, 16 GB RAM, ~€13/mo
LOCATION="fsn1"              # Falkenstein, Germany — EU data residency
IMAGE="ubuntu-24.04"         # LTS, supported until 2029

# ─── Pre-flight checks ─────────────────────────────────────────────────────
echo "==> Checking prerequisites..."

if ! command -v hcloud &>/dev/null; then
    echo "ERROR: hcloud CLI not found."
    echo "Install: brew install hcloud   (macOS)"
    echo "         or see https://github.com/hetznercloud/cli#installation"
    exit 1
fi

if [[ -z "${HCLOUD_TOKEN:-}" ]]; then
    echo "ERROR: HCLOUD_TOKEN is not set."
    echo "Get it from: Hetzner Cloud Console → Project → API Tokens → Create Token"
    echo "Usage: HCLOUD_TOKEN=xxx $0"
    exit 1
fi

if [[ -z "${HETZNER_SSH_KEY_NAME:-}" ]]; then
    echo "ERROR: HETZNER_SSH_KEY_NAME is not set."
    echo "The SSH key must be uploaded to your Hetzner project first."
    echo "Check: hcloud ssh-key list"
    echo "Usage: HETZNER_SSH_KEY_NAME=my-key $0"
    exit 1
fi

echo "==> hcloud version: $(hcloud version)"

# ─── Idempotency check ─────────────────────────────────────────────────────
echo "==> Checking if server '${SERVER_NAME}' already exists..."

EXISTING_IP=$(hcloud server describe "${SERVER_NAME}" --output format='{{.PublicNet.IPv4.IP}}' 2>/dev/null || true)

if [[ -n "${EXISTING_IP}" ]]; then
    echo "==> Server '${SERVER_NAME}' already exists."
    echo "==> IPv4: ${EXISTING_IP}"
    echo "${EXISTING_IP}"
    exit 0
fi

# ─── Create server ─────────────────────────────────────────────────────────
echo "==> Creating server '${SERVER_NAME}'..."
echo "    Type:     ${SERVER_TYPE}"
echo "    Location: ${LOCATION}"
echo "    Image:    ${IMAGE}"
echo "    SSH key:  ${HETZNER_SSH_KEY_NAME}"

hcloud server create \
    --name "${SERVER_NAME}" \
    --type "${SERVER_TYPE}" \
    --location "${LOCATION}" \
    --image "${IMAGE}" \
    --ssh-key "${HETZNER_SSH_KEY_NAME}" \
    --label "project=repeat" \
    --label "env=production"

echo "==> Server created. Fetching IP..."

# Give Hetzner a moment to assign the IP
sleep 3

SERVER_IP=$(hcloud server describe "${SERVER_NAME}" --output format='{{.PublicNet.IPv4.IP}}')

if [[ -z "${SERVER_IP}" ]]; then
    echo "ERROR: Could not retrieve server IP. Check the Hetzner console."
    exit 1
fi

echo ""
echo "==> SUCCESS: Server '${SERVER_NAME}' is running."
echo "==> IPv4:    ${SERVER_IP}"
echo ""
echo "Next steps:"
echo "  1. Point your DNS A record to: ${SERVER_IP}"
echo "     (allow 5–30 minutes for propagation)"
echo "  2. SSH in: ssh root@${SERVER_IP}"
echo "  3. Run: bash infrastructure/provisioning/install-docker.sh"
echo ""
echo "${SERVER_IP}"
