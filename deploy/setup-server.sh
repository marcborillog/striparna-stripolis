#!/usr/bin/env bash
# One-time setup of the shop's own server (Oracle Cloud Always Free, Ubuntu 24.04), Dec 2026: Vercel's free plan
# paused the site for going over its CPU limit. Run as the default "ubuntu" user: bash setup-server.sh
set -euo pipefail
sudo apt-get update -y
sudo DEBIAN_FRONTEND=noninteractive apt-get install -y curl ca-certificates gnupg rsync debian-keyring debian-archive-keyring apt-transport-https netfilter-persistent iptables-persistent
# Node.js 22
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt-get install -y nodejs
# Caddy (HTTPS certificates by itself)
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list >/dev/null
sudo apt-get update -y && sudo apt-get install -y caddy
# Oracle's Ubuntu image only lets SSH in: open the web ports.
for p in 80 443; do sudo iptables -C INPUT -p tcp --dport $p -j ACCEPT 2>/dev/null || sudo iptables -I INPUT 5 -p tcp --dport $p -j ACCEPT; done
sudo netfilter-persistent save
# Swap, so a build never runs out of memory on a small machine.
if [ ! -f /swapfile ]; then sudo fallocate -l 4G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile && echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab; fi
sudo mkdir -p /srv/striparna && sudo chown ubuntu:ubuntu /srv/striparna
sudo cp /srv/striparna/deploy/striparna.service /etc/systemd/system/striparna.service 2>/dev/null || true
echo "setup done"
