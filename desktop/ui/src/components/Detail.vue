<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';
import { useI18n } from 'vue-i18n';
import { api } from '../api';
import { lifecycleDisabled, lifecycleLabelKey } from '../lifecycle';
import { useMarinaStore } from '../stores/marina';

const emit = defineEmits<{ openLogs: [] }>();
const { t } = useI18n();
const store = useMarinaStore();
const port = ref<number | null>(null);
const user = ref('');
const password = ref('');
const editing = ref(false);
const saving = ref(false);

const current = computed(() => store.selectedEngine);
const connection = computed(() => (
  store.connection?.ref === store.selectedRef ? store.connection : null
));
const autostartOn = computed(() => {
  const ids = store.autostart.ids;
  return Array.isArray(ids) && store.selectedRef ? ids.includes(store.selectedRef) : false;
});

watch(() => store.selectedRef, () => {
  editing.value = false;
  saving.value = false;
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

function startEdit() {
  if (!connection.value) return;
  port.value = connection.value.port;
  user.value = connection.value.account.user || '';
  password.value = '';
  editing.value = true;
}

function cancelEdit() {
  editing.value = false;
  password.value = '';
}

async function save() {
  const ref = store.selectedRef;
  if (!ref || !connection.value) return;
  saving.value = true;
  try {
    if (port.value && port.value !== connection.value.port) {
      await api.changePort(ref, port.value);
    }
    const nextUser = user.value && user.value !== connection.value.account.user ? user.value : undefined;
    if (nextUser || password.value) {
      await api.changeAccount(ref, nextUser, password.value || undefined);
    }
    await Promise.all([store.refresh(), store.loadConnection(ref)]);
    editing.value = false;
    password.value = '';
    ElMessage.success(t('detail.saved'));
  } catch (cause) {
    ElMessage.error(cause instanceof Error ? cause.message : String(cause));
  } finally {
    saving.value = false;
  }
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
        <div class="marina-detail-autostart">
          <span class="muted">{{ t('detail.autostart') }}</span>
          <el-switch :model-value="autostartOn" @change="setAutostart" />
        </div>
      </div>

      <div class="marina-card" style="margin-top:16px">
        <div class="marina-detail-head">
          <h3>{{ t('common.connection') }}</h3>
          <el-button v-if="connection && !editing" link @click="startEdit">{{ t('detail.edit') }}</el-button>
        </div>
        <div v-if="!connection" class="muted">{{ t('common.empty') }}</div>
        <el-form v-else-if="editing" label-width="90px">
          <el-form-item :label="t('detail.port')">
            <el-input-number v-model="port" :min="1" :max="65535" controls-position="right" />
          </el-form-item>
          <el-form-item :label="t('detail.account')">
            <el-input v-model="user" style="width:200px" />
          </el-form-item>
          <el-form-item :label="t('detail.password')">
            <el-input
              v-model="password"
              style="width:200px"
              type="password"
              show-password
              :placeholder="t('detail.keepPassword')"
            />
          </el-form-item>
          <el-form-item>
            <el-button type="primary" :loading="saving" @click="save">{{ t('common.save') }}</el-button>
            <el-button :disabled="saving" @click="cancelEdit">{{ t('common.cancel') }}</el-button>
          </el-form-item>
        </el-form>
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
    </template>
  </section>
</template>
