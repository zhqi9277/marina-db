<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';
import { useI18n } from 'vue-i18n';
import { lifecycleDisabled, lifecycleLabelKey } from '../lifecycle';
import { useMarinaStore } from '../stores/marina';

const emit = defineEmits<{ openLogs: [] }>();
const { t } = useI18n();
const store = useMarinaStore();
const port = ref<number | null>(null);
const user = ref('');
const password = ref('');

const current = computed(() => store.selectedEngine);
const connection = computed(() => (
  store.connection?.ref === store.selectedRef ? store.connection : null
));
const autostartOn = computed(() => {
  const ids = store.autostart.ids;
  return Array.isArray(ids) && store.selectedRef ? ids.includes(store.selectedRef) : false;
});

watch(() => store.selectedRef, () => {
  port.value = current.value?.port ?? null;
  user.value = '';
  password.value = '';
}, { immediate: true });

async function copy(text?: string | null) {
  if (!text) return;
  await navigator.clipboard.writeText(text);
  ElMessage.success('已复制');
}

function setAutostart(value: boolean) {
  store.setAutostart([store.selectedRef], value);
}
</script>

<template>
  <section>
    <div v-if="!current" class="marina-card marina-empty">{{ t('detail.choose') }}</div>
    <template v-else>
      <div class="marina-card">
        <el-descriptions :column="2" border>
          <el-descriptions-item :label="t('common.detail')">{{ current.label }} {{ current.version }}</el-descriptions-item>
          <el-descriptions-item :label="t('detail.port')">{{ current.port || '—' }}</el-descriptions-item>
          <el-descriptions-item label="PID">{{ current.pid || '—' }}</el-descriptions-item>
          <el-descriptions-item label="State">{{ current.state || '—' }}</el-descriptions-item>
        </el-descriptions>
        <div style="display:flex;gap:8px;margin-top:14px;flex-wrap:wrap">
          <el-button
            type="success"
            :loading="store.loading"
            :disabled="lifecycleDisabled('start', current.state)"
            @click="store.lifecycle(store.selectedRef, 'start')"
          >{{ t(lifecycleLabelKey('start', current.state)) }}</el-button>
          <el-button
            :loading="store.loading"
            :disabled="lifecycleDisabled('stop', current.state)"
            @click="store.lifecycle(store.selectedRef, 'stop')"
          >{{ t(lifecycleLabelKey('stop', current.state)) }}</el-button>
          <el-button
            :disabled="lifecycleDisabled('restart', current.state)"
            @click="store.lifecycle(store.selectedRef, 'restart')"
          >{{ t('common.restart') }}</el-button>
          <el-button @click="emit('openLogs')">{{ t('common.logs') }}</el-button>
        </div>
      </div>

      <div class="marina-card" style="margin-top:16px">
        <h3>{{ t('common.connection') }}</h3>
        <div v-if="!connection" class="muted">{{ t('common.empty') }}</div>
        <el-descriptions v-else :column="1" border>
          <el-descriptions-item :label="t('detail.port')">{{ connection.port }}</el-descriptions-item>
          <el-descriptions-item :label="t('detail.account')">{{ connection.account.user || '—' }}</el-descriptions-item>
          <el-descriptions-item :label="t('detail.password')">{{ connection.account.password || '—' }}</el-descriptions-item>
          <el-descriptions-item :label="t('detail.mode')">{{ connection.account.mode || '—' }}</el-descriptions-item>
          <el-descriptions-item :label="t('detail.endpoint')">
            <span class="marina-code">{{ connection.endpoint || '—' }}</span>
            <el-button v-if="connection.endpoint" link @click="copy(connection.endpoint)">{{ t('common.copyCli') }}</el-button>
          </el-descriptions-item>
          <el-descriptions-item :label="t('detail.command')">
            <span class="marina-code">{{ connection.command || '—' }}</span>
            <el-button v-if="connection.command" link @click="copy(connection.command)">{{ t('common.copyCli') }}</el-button>
          </el-descriptions-item>
        </el-descriptions>
      </div>

      <div class="marina-card" style="margin-top:16px">
        <h3>{{ t('settings.title') }}</h3>
        <el-form label-width="100px">
          <el-form-item :label="t('detail.changePort')">
            <el-input-number v-model="port" :min="1" :max="65535" controls-position="right" />
            <el-button style="margin-left:8px" @click="port && store.changePort(store.selectedRef, port)">
              {{ t('common.submit') }}
            </el-button>
          </el-form-item>
          <el-form-item :label="t('detail.account')">
            <el-input v-model="user" style="width:160px" />
            <el-input v-model="password" style="width:160px;margin-left:8px" type="password" show-password />
            <el-button style="margin-left:8px" @click="store.changeAccount(store.selectedRef, user, password)">
              {{ t('common.submit') }}
            </el-button>
          </el-form-item>
          <el-form-item label="Autostart">
            <el-switch
              :model-value="autostartOn"
              @change="setAutostart"
            />
          </el-form-item>
        </el-form>
      </div>
    </template>
  </section>
</template>
