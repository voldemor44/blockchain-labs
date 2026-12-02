# Image des labs Python (A1, A3, S1, S3 partie 2) pour l'option « Docker sur PC ».
# Construction :  docker build -t cours-blockchain-python --build-arg PARCOURS=ia -f Dockerfile .
FROM python:3.12-slim
ARG PARCOURS=ia
RUN apt-get update && apt-get install -y --no-install-recommends git curl jq procps && rm -rf /var/lib/apt/lists/*
COPY requirements-ia.txt requirements-sr.txt /tmp/
RUN pip install --no-cache-dir -r /tmp/requirements-${PARCOURS}.txt
RUN useradd -m -u 1000 etudiant
USER etudiant
WORKDIR /labs
EXPOSE 8888
CMD ["jupyter", "lab", "--ip=0.0.0.0", "--port=8888", "--no-browser", "--ServerApp.root_dir=/labs"]
