#!/usr/bin/env bash
# source env-org1.sh : agir au nom de l'Org2
ORG_LAB=2 source "$(dirname "${BASH_SOURCE[0]}")/env-org.sh"
unset ORG_LAB
