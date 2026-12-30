FROM apify/actor-node:24

COPY --chown=myuser package*.json ./
RUN npm --quiet set progress=false \
    && npm install --omit=dev \
    && rm -rf /root/.npm

COPY --chown=myuser . ./

CMD npm start --silent
