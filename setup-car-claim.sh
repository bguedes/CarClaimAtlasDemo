#!/bin/bash

# Install and start the whole demo on macOS or Linux.
# Usage: ./setup-car-claim.sh
# It can be run again at any time: existing data is kept.

set -e
cd "$(dirname "$0")"

MODELS=("gemma4:12b" "bge-m3")
OLLAMA_URL="http://localhost:11434"
MONGO_URI="mongodb://user:pass@localhost:27017/CarClaims?directConnection=true&authSource=admin"

info()  { echo -e "\033[0;32m[INFO]\033[0m $1"; }
error() { echo -e "\033[0;31m[ERROR]\033[0m $1" >&2; exit 1; }

# Try a command every 2 seconds, 30 times
wait_for() {
    for _ in $(seq 30); do
        "$@" >/dev/null 2>&1 && return 0
        sleep 2
    done
    return 1
}

info "1/5 Checking Docker and Ollama"
command -v docker >/dev/null || error "Docker is not installed: https://www.docker.com/products/docker-desktop/"
docker info >/dev/null 2>&1 || error "Docker is not running. Start Docker Desktop, then run this script again."
docker compose version >/dev/null 2>&1 || error "Docker Compose is missing. Update Docker Desktop."
command -v ollama >/dev/null || error "Ollama is not installed: https://ollama.com/download"

if ! curl -fs "$OLLAMA_URL/api/version" >/dev/null; then
    info "Starting Ollama"
    nohup ollama serve >/dev/null 2>&1 &
    wait_for curl -fs "$OLLAMA_URL/api/version" || error "Ollama does not start. Start it by hand, then run this script again."
fi
version=$(curl -fs "$OLLAMA_URL/api/version" | sed 's/.*"version":"\([^"]*\)".*/\1/')
case "$version" in
    0.[0-9].*|0.1[0-9].*) error "Ollama $version is too old for gemma4. Update it: https://ollama.com/download" ;;
esac
info "Ollama $version"

info "2/5 AI models"
for model in "${MODELS[@]}"; do
    if ollama show "$model" >/dev/null 2>&1; then
        info "$model is already there"
    else
        ollama pull "$model" || error "Could not download $model. Check your connection and update Ollama."
    fi
done

info "3/5 MongoDB and the example claims"
docker compose up -d --wait mongodb
claims=$(docker compose exec -T mongodb mongosh "$MONGO_URI" --quiet --eval "db.vehicle_damage.countDocuments()")
if [ "$claims" = "0" ]; then
    docker compose cp init/dataset/CarClaims.vehicle_damage.json mongodb:/tmp/claims.json
    docker compose exec -T mongodb mongoimport --uri "$MONGO_URI" --collection vehicle_damage --jsonArray --file /tmp/claims.json
else
    info "$claims claims are already there, nothing to import"
fi

info "4/5 Building and starting the demo"
docker compose up -d --build

info "5/5 Search indexes"
docker compose exec -T car-claim-server node createIndexes.js

wait_for curl -fs http://localhost:8080 || error "The web app does not answer. See: docker compose logs"
info "The demo is ready: http://localhost:8080"
info "To stop it: docker compose down"
