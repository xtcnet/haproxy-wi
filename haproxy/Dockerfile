FROM haproxy:2.9-alpine

USER root
RUN mkdir -p /var/run/haproxy /etc/haproxy/certs && \
    chmod 777 /var/run/haproxy /etc/haproxy /etc/haproxy/certs

COPY haproxy.cfg /etc/haproxy/haproxy.cfg
RUN chmod 666 /etc/haproxy/haproxy.cfg

EXPOSE 80 443 8404

CMD ["haproxy", "-f", "/etc/haproxy/haproxy.cfg"]
