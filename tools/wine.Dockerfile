FROM debian:trixie-slim
RUN apt-get update && apt-get install -y --no-install-recommends wine wine64 ca-certificates xvfb procps && rm -rf /var/lib/apt/lists/*
RUN useradd -m -u 1000 w
USER w
ENV WINEDEBUG=-all WINEPREFIX=/home/w/.wine
RUN wineboot -i; wineserver -w; true
