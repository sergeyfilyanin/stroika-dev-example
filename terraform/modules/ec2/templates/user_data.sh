#!/bin/bash
set -euo pipefail

exec > >(tee /var/log/user-data.log) 2>&1

dnf update -y
dnf install -y docker git htop vim curl wget jq

systemctl start docker
systemctl enable docker
usermod -aG docker ec2-user

DOCKER_CONFIG=/usr/local/lib/docker
mkdir -p $DOCKER_CONFIG/cli-plugins
curl -SL "https://github.com/docker/compose/releases/download/v2.24.0/docker-compose-linux-x86_64" \
    -o $DOCKER_CONFIG/cli-plugins/docker-compose
chmod +x $DOCKER_CONFIG/cli-plugins/docker-compose
ln -sf $DOCKER_CONFIG/cli-plugins/docker-compose /usr/local/bin/docker-compose

%{ if swap_size_gb > 0 ~}
dd if=/dev/zero of=/swapfile bs=1M count=$((${swap_size_gb} * 1024))
chmod 600 /swapfile
mkswap /swapfile
swapon /swapfile
echo "/swapfile none swap sw 0 0" >> /etc/fstab
%{ endif ~}

mkdir -p /home/ec2-user/${project_name}
chown -R ec2-user:ec2-user /home/ec2-user/${project_name}

cat >> /etc/sysctl.conf <<EOF
net.core.somaxconn = 65535
vm.swappiness = 10
EOF
sysctl -p

cat > /home/ec2-user/deploy.sh <<'EOF'
#!/bin/bash
set -e
cd ~/stroika
git pull origin main
docker compose pull
docker compose up -d
docker image prune -f
EOF
chmod +x /home/ec2-user/deploy.sh
chown ec2-user:ec2-user /home/ec2-user/deploy.sh

echo "Bootstrap complete"
